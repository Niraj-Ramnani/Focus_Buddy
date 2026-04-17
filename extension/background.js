const API_BASE = 'http://localhost:5000/api';
let distractedSeconds = 0;
let lastClassification = null;
let focusedSeconds = 0;
let lastNotificationTime = 0;
const sentMilestones = new Set();

let state = {
  isTracking: false,
  isPaused: false,
  currentTab: null,
  tabStartTime: 0,
  tabSwitchCount: 0,
  sessionTime: 0,   // elapsed seconds (from backend)
  idleTime: 0,
  isIdle: false,
  sessionId: null,  // backend session _id
  authToken: null,  // JWT from Dashboard
  pendingActivities: [],
  lastSiteClassification: null, // { domain, classification, source, updatedAt }
};

// --- API Helper ---
const apiFetch = async (url, options = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    ...(state.authToken ? { 'Authorization': `Bearer ${state.authToken}` } : {}),
    ...(options.headers || {}),
  };
  return fetch(url, { ...options, headers });
};

const hasAuthToken = () => !!state.authToken;
const frequencyMap = { low: 20, medium: 15, high: 5 };

const fmtDuration = (seconds) => {
  const s = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

const sendNotification = (type, data = {}) => {
  const configs = {
    distraction_alert: {
      title: 'FocusBuddy - Stay Focused! ⚡',
      message: `You've been on ${data.domain || 'this site'} for ${data.minutes || 0} minutes`,
      iconUrl: 'assets/icon48.png'
    },
    focus_milestone: {
      title: 'Great Work! 🎯',
      message: `${data.minutes || 0} minutes of deep focus. Time for a short break!`,
      iconUrl: 'assets/icon48.png'
    },
    session_complete: {
      title: 'Session Complete ✓',
      message: `Focus: ${data.focusedTime || '0m'} | Distracted: ${data.distractedTime || '0m'} | Score: ${data.score || 0}%`,
      iconUrl: 'assets/icon48.png'
    },
    break_reminder: {
      title: 'Break Time ☕',
      message: "You've been working for a while. Take a 5-min break!",
      iconUrl: 'assets/icon48.png'
    }
  };

  const config = configs[type];
  if (!config) return;

  chrome.notifications.create(`fb_${type}_${Date.now()}`, {
    type: 'basic',
    iconUrl: config.iconUrl,
    title: config.title,
    message: config.message,
    priority: 2,
    buttons: type === 'distraction_alert' ? [{ title: 'Get Back to Work' }] : []
  });
};

const getStoredSettings = async () => {
  const data = await chrome.storage.local.get('focusbuddy_settings');
  return data?.focusbuddy_settings || {};
};

const getStoredUser = async () => {
  const data = await chrome.storage.local.get('focusbuddy_user');
  return data?.focusbuddy_user || {};
};

const isPremium = async () => {
  const user = await getStoredUser();
  return user?.plan === 'premium';
};

const fetchAndStoreSettings = async () => {
  if (!hasAuthToken()) return;
  try {
    const res = await apiFetch(`${API_BASE}/settings`, { method: 'GET' });
    if (!res.ok) return;
    const data = await res.json();
    const toStore = {
      ...(data.settings || {}),
      focusbuddy_user: {
        plan: data.plan || 'free',
        name: data.name || '',
        email: data.email || ''
      }
    };
    await chrome.storage.local.set({
      focusbuddy_settings: toStore,
      focusbuddy_user: toStore.focusbuddy_user
    });
  } catch {
    // best-effort only
  }
};

const fastFocusedDomains = [
  'github.com', 'stackoverflow.com', 'developer.mozilla.org', 'notion.so', 'leetcode.com',
  'freecodecamp.org', 'coursera.org', 'udemy.com', 'edx.org', 'kaggle.com'
];

const fastDistractedDomains = [
  'instagram.com', 'facebook.com', 'x.com', 'twitter.com', 'reddit.com', 'tiktok.com',
  'netflix.com', 'youtube.com', 'youtube.in', 'hotstar.com', 'primevideo.com'
];

const quickDomainClassification = (url) => {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (fastDistractedDomains.some((d) => host.includes(d))) {
      return { domain: host, classification: 'distracted', source: 'rule_based_local', updatedAt: Date.now() };
    }
    if (fastFocusedDomains.some((d) => host.includes(d))) {
      return { domain: host, classification: 'focused', source: 'rule_based_local', updatedAt: Date.now() };
    }
    return { domain: host, classification: 'neutral', source: 'rule_based_local', updatedAt: Date.now() };
  } catch {
    return null;
  }
};

const injectFreezeOverlay = (duration, allowSkip) => {
  const existing = document.getElementById('fb-freeze');
  if (existing) existing.remove();

  const seconds = duration === '10s' ? 10 : duration === '30s' ? 30 : 60;
  let remaining = seconds;

  const overlay = document.createElement('div');
  overlay.id = 'fb-freeze';
  overlay.innerHTML = `
    <div style="
      position: fixed;
      top: 0; left: 0;
      width: 100vw; height: 100vh;
      background: rgba(0,0,0,0.92);
      backdrop-filter: blur(12px);
      z-index: 2147483647;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      font-family: Inter, sans-serif;
    ">
      <div style="
        width: 56px; height: 56px;
        background: #2563EB;
        border-radius: 14px;
        display: flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 24px;
      ">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
          <path d="M13 2L4.5 13.5H12L11 22L19.5 10.5H12L13 2Z" fill="white"/>
        </svg>
      </div>
      <h1 style="color: white; font-size: 28px; font-weight: 700; margin: 0 0 8px;">Focus Break</h1>
      <p style="
        color: #94a3b8; font-size: 16px; text-align: center; max-width: 360px;
        line-height: 1.6; margin: 0 0 32px; padding: 0 24px;
      ">
        You've been distracted for a while.
        Take a breath and refocus.
      </p>
      <div style="
        font-size: 48px; font-weight: 700; color: #2563EB;
        font-variant-numeric: tabular-nums; margin-bottom: 16px;
      " id="fb-countdown">${remaining}</div>
      <p style="color: #475569; font-size: 13px; margin: 0 0 24px;">seconds until screen unlocks</p>
      <div style="
        width: 280px; height: 4px; background: #1e293b; border-radius: 2px;
        overflow: hidden; margin-bottom: 24px;
      ">
        <div id="fb-progress" style="
          height: 100%; width: 0%; background: #2563EB;
          border-radius: 2px; transition: width 1s linear;
        "></div>
      </div>
      ${allowSkip ? `
        <button id="fb-skip" style="
          background: transparent; border: 1px solid #334155; color: #94a3b8;
          padding: 8px 20px; border-radius: 8px; font-size: 13px;
          cursor: pointer; margin-top: 8px;
        ">Skip (not recommended)</button>
      ` : ''}
      <p style="
        position: absolute; bottom: 24px; color: #334155; font-size: 12px;
      ">FocusBuddy - protecting your focus</p>
    </div>
  `;

  document.body.appendChild(overlay);

  const stopEvent = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };
  overlay.addEventListener('wheel', stopEvent, { passive: false });
  overlay.addEventListener('keydown', stopEvent, { passive: false });

  const timer = setInterval(() => {
    remaining -= 1;
    const el = document.getElementById('fb-countdown');
    const progress = document.getElementById('fb-progress');
    if (el) el.textContent = String(Math.max(remaining, 0));
    if (progress) {
      const pct = ((seconds - remaining) / seconds) * 100;
      progress.style.width = `${Math.min(100, Math.max(0, pct))}%`;
    }
    if (remaining <= 0) {
      clearInterval(timer);
      overlay.remove();
    }
  }, 1000);

  if (allowSkip) {
    document.getElementById('fb-skip')?.addEventListener('click', () => {
      clearInterval(timer);
      overlay.remove();
    });
  }
};

const triggerScreenFreeze = async (sf) => {
  const duration = sf?.duration || '30s';
  const allowSkip = !!sf?.allowSkip;
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tabs || !tabs.length || !tabs[0]?.id) return;

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tabs[0].id },
      func: injectFreezeOverlay,
      args: [duration, allowSkip]
    });
  } catch {
    // likely restricted page
  }
};

const checkScreenFreezeTrigger = async () => {
  const store = await chrome.storage.local.get(['lastSiteClassification', 'focusbuddy_settings']);
  const classification = store?.lastSiteClassification?.classification || null;
  lastClassification = classification;

  if (classification === 'distracted') {
    distractedSeconds += 5;
    focusedSeconds = 0;
  } else if (classification === 'focused') {
    distractedSeconds = 0;
    focusedSeconds += 5;
    const focusedMins = Math.floor(focusedSeconds / 60);
    [25, 50, 90].forEach((milestone) => {
      if (focusedMins >= milestone && !sentMilestones.has(milestone)) {
        sentMilestones.add(milestone);
        isPremium().then((premium) => {
          if (premium) {
            sendNotification('focus_milestone', { minutes: milestone });
          }
        });
      }
    });
  }

  const sfSettings = store?.focusbuddy_settings || {};
  const sf = sfSettings?.screenFreeze || {};
  const notif = sfSettings?.notifications || {};
  const user = await getStoredUser();
  const premium = user?.plan === 'premium';

  const triggerVal = Number(sf.triggerValue ?? sf.triggerAfterMinutes ?? 10);
  const isSeconds = sf.triggerUnit === 'seconds';
  const thresholdSeconds = isSeconds ? triggerVal : triggerVal * 60;

  if (
    premium &&
    sf.enabled === true &&
    triggerVal > 0 &&
    distractedSeconds >= thresholdSeconds
  ) {
    await triggerScreenFreeze(sf);
    distractedSeconds = 0;
  }

  if (
    premium &&
    notif.enabled === true &&
    classification === 'distracted'
  ) {
    const triggerMins = Number(
      notif.triggerAfterMinutes || frequencyMap[notif.frequency] || frequencyMap.medium
    );
    const now = Date.now();
    const minsSinceLast = (now - lastNotificationTime) / 60000;
    if (minsSinceLast >= triggerMins) {
      let domain = 'this site';
      try {
        domain = state.currentTab?.url ? new URL(state.currentTab.url).hostname : 'this site';
      } catch {
        domain = 'this site';
      }
      sendNotification('distraction_alert', {
        domain,
        minutes: Math.floor(distractedSeconds / 60) || 1
      });
      lastNotificationTime = now;
    }
  }
};

// Load persisted state on startup
chrome.storage.local.get(['isTracking', 'tabSwitchCount', 'sessionTime', 'sessionId', 'isPaused', 'authToken', 'pendingActivities', 'lastSiteClassification'], (res) => {
  state.isTracking = res.isTracking || false;
  state.isPaused = res.isPaused || false;
  state.tabSwitchCount = res.tabSwitchCount || 0;
  state.sessionTime = res.sessionTime || 0;
  state.sessionId = res.sessionId || null;
  state.authToken = res.authToken || null;
  state.pendingActivities = Array.isArray(res.pendingActivities) ? res.pendingActivities : [];
  state.lastSiteClassification = res.lastSiteClassification || null;

  // ALWAYS sync from backend on startup — picks up sessions started from the dashboard
  syncSessionFromBackend();
  fetchAndStoreSettings();
});

// Broadcast state to popup if open
const broadcastState = () => {
  chrome.runtime.sendMessage({ action: 'UPDATE_STATE', state }).catch(() => {});
};

// Sync elapsed time from the backend active session
const syncSessionFromBackend = async () => {
  if (!hasAuthToken()) return;
  try {
    const res = await apiFetch(`${API_BASE}/session/active`);
    if (res.ok) {
      const data = await res.json();
      if (data && data._id) {
        // Ensure tracking is true if backend has an active session
        state.sessionId = data._id;
        state.sessionTime = data.elapsedSeconds || 0;
        const wasTracking = state.isTracking;
        const wasPaused = state.isPaused;
        state.isTracking = true;
        state.isPaused = data.isPaused || false;

        // If it was tracking and not paused, but now is paused, finalize time
        if (wasTracking && !wasPaused && state.isPaused) {
          await finalizeCurrentTabTime();
          state.tabStartTime = 0; // stop accumulating local time
        }

        chrome.storage.local.set({
          sessionId: state.sessionId,
          sessionTime: state.sessionTime,
          isPaused: state.isPaused,
          isTracking: true
        });

        // If it wasn't tracking before, we need to track the current tab immediately
        if (!wasTracking && !state.isPaused) {
           chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
             if (tabs.length > 0) startTrackingTab(tabs[0]);
             else broadcastState();
           });
        } else {
           broadcastState();
        }
      } else {
        // No active session on backend — reset
        if (state.isTracking) {
          await finalizeCurrentTabTime();
          state.isTracking = false;
          state.sessionId = null;
          state.sessionTime = 0;
          state.isPaused = false;
          state.currentTab = null;
          state.tabStartTime = 0;
          chrome.storage.local.set({ isTracking: false, sessionId: null, sessionTime: 0, isPaused: false });
          broadcastState();
        }
      }
    }
  } catch (err) {
    // Backend unreachable — continue counting locally
  }
};

// Track active tab changes
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  if (!state.isTracking || state.isPaused) return;
  state.tabSwitchCount++;
  chrome.storage.local.set({ tabSwitchCount: state.tabSwitchCount });

  if (state.tabSwitchCount > 10) {
    chrome.notifications.create('', {
      type: 'basic',
      iconUrl: 'assets/icon48.png',
      title: 'FocusBuddy Alert',
      message: 'Too many tab switches! Stay focused.'
    });
    state.tabSwitchCount = 0;
  }

  await finalizeCurrentTabTime();
  chrome.tabs.get(activeInfo.tabId, (tab) => { startTrackingTab(tab); });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (!state.isTracking || state.isPaused) return;
  if (changeInfo.status === 'complete' && tab.active) {
    if (state.currentTab && state.currentTab.id === tab.id) {
      finalizeCurrentTabTime();
      startTrackingTab(tab);
    }
  }
});

const startTrackingTab = (tab) => {
  if (!tab) return; 
  if (tab.url && !tab.url.startsWith('chrome://')) {
    state.currentTab = { id: tab.id, url: tab.url, title: tab.title };
    state.tabStartTime = Date.now();
    const quick = quickDomainClassification(tab.url);
    if (quick) {
      state.lastSiteClassification = quick;
      chrome.storage.local.set({ lastSiteClassification: quick });
    }
    broadcastState();
  } else {
    state.currentTab = null;
  }
};

const finalizeCurrentTabTime = async () => {
  if (state.currentTab && state.tabStartTime > 0 && !state.isIdle) {
    const timeSpent = Math.floor((Date.now() - state.tabStartTime) / 1000);
    if (timeSpent > 0) {
      await sendActivityData(state.currentTab.url, state.currentTab.title, timeSpent);
      state.sessionTime += timeSpent;
      chrome.storage.local.set({ sessionTime: state.sessionTime });
    }
  }
  state.tabStartTime = Date.now();
};

const sendActivityData = async (url, title, timeSpent) => {
  if (!hasAuthToken()) return;

  const platform = url.includes('youtube.com') ? 'youtube' : 'web';
  const videoTitle = platform === 'youtube' ? title.replace(/ - YouTube$/, '') : null;
  
  const payload = {
    url,
    title,
    timeSpent,
    timestamp: new Date().toISOString(),
    platform,
    videoTitle,
    channelName: null
  };

  try {
    const res = await apiFetch(`${API_BASE}/track`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      throw new Error(`Track API failed ${res.status}`);
    }
    const saved = await res.json().catch(() => null);
    const classification = saved?.classification || null;
    const source = saved?.classificationSource || null;
    let domain = null;
    try {
      domain = new URL(url).hostname;
    } catch {
      domain = null;
    }
    if (classification && domain) {
      state.lastSiteClassification = {
        domain,
        classification,
        source,
        updatedAt: Date.now()
      };
      chrome.storage.local.set({ lastSiteClassification: state.lastSiteClassification });
      broadcastState();
    }
  } catch (error) {
    state.pendingActivities.push(payload);
    chrome.storage.local.set({ pendingActivities: state.pendingActivities });
    console.error('[FocusBuddy] Failed to send tracking data, queued for retry:', error);
  }
};

const flushPendingActivities = async () => {
  if (!hasAuthToken() || !state.pendingActivities.length) return;
  const queue = [...state.pendingActivities];
  const remaining = [];

  for (const item of queue) {
    try {
      const res = await apiFetch(`${API_BASE}/track`, {
        method: 'POST',
        body: JSON.stringify(item)
      });
      if (!res.ok) throw new Error(`Track API failed ${res.status}`);
    } catch {
      remaining.push(item);
    }
  }

  state.pendingActivities = remaining;
  chrome.storage.local.set({ pendingActivities: remaining });
};

// Periodic save and sync every 5 seconds
setInterval(async () => {
  if (state.isTracking && !state.isPaused && !state.isIdle && state.currentTab) {
    const elapsed = Math.floor((Date.now() - state.tabStartTime) / 1000);
    if (elapsed >= 5) {
      await finalizeCurrentTabTime();
      broadcastState();
    }
  }
  await flushPendingActivities();
  // Sync from backend every 30s to keep clocks aligned
}, 5000);

// Every 10s, re-sync elapsed time + state from backend (catches dashboard-initiated sessions)
setInterval(syncSessionFromBackend, 10000);
setInterval(fetchAndStoreSettings, 5 * 60 * 1000);
setInterval(checkScreenFreezeTrigger, 5 * 1000);

chrome.runtime.onInstalled.addListener(async () => {
  try {
    if (typeof Notification !== 'undefined' && Notification.requestPermission) {
      await Notification.requestPermission();
    }
  } catch {
    // ignore
  }
});

chrome.notifications.onButtonClicked.addListener((notifId, btnIndex) => {
  if (btnIndex === 0) {
    chrome.notifications.clear(notifId);
  }
});

// Message handler
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'IDLE_STATUS') {
    if (request.isIdle) {
      finalizeCurrentTabTime();
      state.isIdle = true;
    } else {
      state.isIdle = false;
      state.tabStartTime = Date.now();
    }
    broadcastState();
  }

  else if (request.action === 'START_SESSION') {
    (async () => {
      if (!hasAuthToken()) {
        sendResponse({ ...state, error: 'Please sign in on the FocusBuddy dashboard first.' });
        return;
      }
      try {
        // If already paused, resume instead of starting new
        if (state.isTracking && state.isPaused && state.sessionId) {
          const res = await apiFetch(`${API_BASE}/session/resume`, { method: 'POST' });
          if (res.ok) {
            const data = await res.json();
            state.isPaused = false;
            state.sessionTime = data.elapsedSeconds || state.sessionTime;
            state.tabStartTime = Date.now();
            chrome.storage.local.set({ isPaused: false, sessionTime: state.sessionTime });
            broadcastState();
            sendResponse(state);
            return;
          }
        }
        // Start a new session
        const res = await apiFetch(`${API_BASE}/session/start`, { method: 'POST' });
        if (res.ok) {
          const session = await res.json();
          state.isTracking = true;
          state.isPaused = false;
          state.sessionId = session._id;
          state.sessionTime = 0;
          state.tabSwitchCount = 0;
          chrome.storage.local.set({ isTracking: true, isPaused: false, sessionId: session._id, sessionTime: 0 });
        }
      } catch (err) {
        sendResponse({ ...state, error: 'Unable to start session from backend.' });
        return;
      }

      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs.length > 0) startTrackingTab(tabs[0]);
      });
      sendResponse(state);
    })();
    return true; // async response
  }

  else if (request.action === 'PAUSE_SESSION') {
    (async () => {
      if (!hasAuthToken()) {
        sendResponse({ ...state, error: 'Please sign in on the FocusBuddy dashboard first.' });
        return;
      }
      await finalizeCurrentTabTime();
      state.isPaused = true;
      state.tabStartTime = 0;
      chrome.storage.local.set({ isPaused: true });
      try {
        await apiFetch(`${API_BASE}/session/pause`, { method: 'POST' });
      } catch (err) { /* offline */ }
      broadcastState();
      sendResponse(state);
    })();
    return true;
  }

  else if (request.action === 'RESUME_SESSION') {
    (async () => {
      if (!hasAuthToken()) {
        sendResponse({ ...state, error: 'Please sign in on the FocusBuddy dashboard first.' });
        return;
      }
      try {
        const res = await apiFetch(`${API_BASE}/session/resume`, { method: 'POST' });
        if (res.ok) {
          const data = await res.json();
          state.sessionTime = data.elapsedSeconds || state.sessionTime;
        }
      } catch (err) { /* offline */ }
      state.isPaused = false;
      state.tabStartTime = Date.now();
      chrome.storage.local.set({ isPaused: false, sessionTime: state.sessionTime });
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs.length > 0) startTrackingTab(tabs[0]);
      });
      broadcastState();
      sendResponse(state);
    })();
    return true;
  }

  else if (request.action === 'SET_TOKEN') {
    state.authToken = request.token;
    chrome.storage.local.set({ authToken: state.authToken });
    flushPendingActivities();
    fetchAndStoreSettings();
    syncSessionFromBackend(); // Immediately sync state using the new identity
    sendResponse({ success: true });
  }
  else if (request.action === 'REFRESH_SETTINGS' || request.type === 'REFRESH_SETTINGS') {
    fetchAndStoreSettings().then(() => sendResponse({ success: true }));
    return true;
  }

  else if (request.action === 'STOP_SESSION') {
    (async () => {
      if (!hasAuthToken()) {
        sendResponse({ ...state, error: 'Please sign in on the FocusBuddy dashboard first.' });
        return;
      }
      await finalizeCurrentTabTime();
      await flushPendingActivities();
      let stopPayload = null;
      try {
        const stopRes = await apiFetch(`${API_BASE}/session/stop`, {
          method: 'POST',
          body: JSON.stringify({ sessionId: state.sessionId })
        });
        if (stopRes.ok) {
          stopPayload = await stopRes.json().catch(() => null);
        }
      } catch (err) { /* offline */ }
      const premium = await isPremium();
      if (premium && stopPayload) {
        const focused = Number(stopPayload.focusedTime || 0);
        const distracted = Number(stopPayload.distractedTime || 0);
        const total = Number(stopPayload.totalTime || focused + distracted || 1);
        const score = total > 0 ? Math.round((focused / total) * 100) : 0;
        sendNotification('session_complete', {
          focusedTime: fmtDuration(focused),
          distractedTime: fmtDuration(distracted),
          score
        });
      }
      state.isTracking = false;
      state.isPaused = false;
      state.sessionTime = 0;
      state.sessionId = null;
      state.tabSwitchCount = 0;
      state.currentTab = null;
      state.tabStartTime = 0;
      distractedSeconds = 0;
      focusedSeconds = 0;
      sentMilestones.clear();
      chrome.storage.local.set({ isTracking: false, isPaused: false, sessionId: null, sessionTime: 0, tabSwitchCount: 0 });
      broadcastState();
      sendResponse(state);
    })();
    return true;
  }

  else if (request.action === 'GET_STATE') {
    let additionalTime = 0;
    if (state.isTracking && !state.isPaused && state.currentTab && !state.isIdle && state.tabStartTime > 0) {
      additionalTime = Math.floor((Date.now() - state.tabStartTime) / 1000);
    }
    const derivedState = { ...state, currentSessionTimeMs: state.sessionTime + additionalTime };
    sendResponse(derivedState);
  }

  else if (request.action === 'FORCE_SYNC') {
    syncSessionFromBackend().then(() => sendResponse(state));
    return true;
  }

  return true;
});
