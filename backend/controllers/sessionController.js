const Session = require('../models/Session');
const Activity = require('../models/Activity');

const getUserIdOrReject = (req, res) => {
  if (!req.user || !req.user._id) {
    res.status(401).json({ message: 'Authentication required' });
    return null;
  }
  return req.user._id;
};

const startSession = async (req, res) => {
  try {
    const userId = getUserIdOrReject(req, res);
    if (!userId) return;

    // Close any existing open session for this user
    await Session.updateMany(
      { userId, endTime: null },
      { $set: { endTime: new Date(), isPaused: false } }
    );

    const session = await Session.create({
      userId,
      startTime: new Date(),
      isPaused: false,
      pausedSeconds: 0,
    });
    res.status(201).json(session);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const pauseSession = async (req, res) => {
  try {
    const userId = getUserIdOrReject(req, res);
    if (!userId) return;
    const session = await Session.findOne({ userId, endTime: null, isPaused: false }).sort({ startTime: -1 });
    if (!session) return res.status(404).json({ message: 'No active session found' });

    session.isPaused = true;
    session.pausedAt = new Date();
    await session.save();
    res.json(session);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const resumeSession = async (req, res) => {
  try {
    const userId = getUserIdOrReject(req, res);
    if (!userId) return;
    const session = await Session.findOne({ userId, endTime: null, isPaused: true }).sort({ startTime: -1 });
    if (!session) return res.status(404).json({ message: 'No paused session found' });

    if (session.pausedAt) {
      const pausedDuration = Math.floor((Date.now() - new Date(session.pausedAt).getTime()) / 1000);
      session.pausedSeconds = (session.pausedSeconds || 0) + pausedDuration;
    }
    session.isPaused = false;
    session.pausedAt = null;
    await session.save();
    res.json(session);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const stopSession = async (req, res) => {
  const { sessionId, totalTime, focusedTime, distractedTime } = req.body;
  try {
    let session;
    if (sessionId) {
      session = await Session.findById(sessionId);
    } else {
      // Stop the most recent open session for this user
      const userId = getUserIdOrReject(req, res);
      if (!userId) return;
      session = await Session.findOne({ userId, endTime: null }).sort({ startTime: -1 });
    }
    if (!session) return res.status(404).json({ message: 'Session not found' });

    session.endTime = new Date();
    session.isPaused = false;
    session.pausedAt = null;

    // Aggregate activity data from the session window
    const activities = await Activity.find({
      userId: session.userId,
      timestamp: { $gte: session.startTime, $lte: session.endTime }
    });

    let fTime = 0;
    let dTime = 0;
    activities.forEach(a => {
      if (a.classification === 'focused') fTime += a.timeSpent;
      else if (a.classification === 'distracted') dTime += a.timeSpent;
    });

    if (totalTime !== undefined) {
      session.totalTime = totalTime;
      session.focusedTime = focusedTime !== undefined ? focusedTime : fTime;
      session.distractedTime = distractedTime !== undefined ? distractedTime : dTime;
    } else {
      // Calculate from timestamps if client didn't provide totalTime
      const rawElapsed = Math.floor((new Date(session.endTime) - new Date(session.startTime)) / 1000);
      session.totalTime = Math.max(rawElapsed - (session.pausedSeconds || 0), 0);
      session.focusedTime = fTime;
      session.distractedTime = dTime;
    }

    const updatedSession = await session.save();
    res.json(updatedSession);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getActiveSession = async (req, res) => {
  try {
    const userId = getUserIdOrReject(req, res);
    if (!userId) return;

    const session = await Session.findOne({ userId, endTime: null }).sort({ startTime: -1 });
    if (!session) return res.json(null);

    // Compute elapsed seconds on the server so both clients agree
    const now = Date.now();
    const startMs = new Date(session.startTime).getTime();
    let pausedSecs = session.pausedSeconds || 0;
    // If currently paused, add the ongoing pause duration
    if (session.isPaused && session.pausedAt) {
      pausedSecs += Math.floor((now - new Date(session.pausedAt).getTime()) / 1000);
    }
    const elapsedSeconds = Math.max(Math.floor((now - startMs) / 1000) - pausedSecs, 0);

    res.json({
      _id: session._id,
      startTime: session.startTime,
      isPaused: session.isPaused,
      pausedSeconds: pausedSecs,
      elapsedSeconds,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { startSession, pauseSession, resumeSession, stopSession, getActiveSession };
