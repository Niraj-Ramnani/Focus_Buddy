import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import TopNavBar from '../components/TopNavBar';
import Footer from '../components/Footer';
import { getJSON, postJSON, fmtDuration } from '../utils/api';
import { useCurrentUser } from '../hooks/useCurrentUser';

export default function Insights() {
  const { user, loading: userLoading } = useCurrentUser();
  const [today, setToday] = useState(null);
  const [weekly, setWeekly] = useState({});
  const [loading, setLoading] = useState(true);
  const [lastAnalyzed, setLastAnalyzed] = useState(null);
  const [aiInsights, setAiInsights] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState(false);

  const [chatMessages, setChatMessages] = useState([
    { 
      role: 'assistant', 
      text: `Hi! I'm your Focus Coach 🎯 I've analyzed your activity. Ask me anything about your productivity!` 
    }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef(null);

  const fetchData = useCallback(async () => {
    try {
      const [todayData, weeklyData] = await Promise.all([
        getJSON('/api/dashboard/today'),
        getJSON('/api/dashboard/weekly'),
      ]);
      setToday(todayData);
      setWeekly(weeklyData);
      setLastAnalyzed(new Date());
    } catch (err) {
      console.error('Insights fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAiInsights = useCallback(async () => {
    setAiLoading(true);
    setAiError(false);
    try {
      const data = await getJSON('/api/ai/insights');
      setAiInsights(data);
    } catch (err) {
      console.error('AI insights error:', err);
      setAiError(true);
    } finally {
      setAiLoading(false);
    }
  }, []);

  const handleRefresh = () => {
    fetchData();
    fetchAiInsights();
  };

  useEffect(() => {
    fetchData();
    fetchAiInsights();
    const id = setInterval(() => {
      fetchData();
      fetchAiInsights();
    }, 20_000);

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        fetchData();
        fetchAiInsights();
      }
    };
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(id);
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [fetchData, fetchAiInsights]);

  const sendChatMessage = async () => {
    if (!chatInput.trim() || chatLoading) return;
    const userMsg = chatInput.trim();
    setChatInput('');
    setChatMessages(prev => [
      ...prev, 
      { role: 'user', text: userMsg }
    ]);
    setChatLoading(true);
    try {
      const res = await postJSON('/api/ai/chat', {
        message: userMsg,
        context: {
          focusScore,
          totalTime: weekTotal,
          focusedTime: weekFocused,
          distractedTime: weekTotal - weekFocused,
          topSites: aiInsights?.metrics?.topSites || [],
          categoryBreakdown: aiInsights?.metrics?.categoryBreakdown || {},
          heatmapData: aiInsights?.metrics?.heatmapData || {}
        }
      });
      setChatMessages(prev => [
        ...prev, 
        { role: 'assistant', text: res.reply }
      ]);
    } catch {
      setChatMessages(prev => [
        ...prev, 
        { 
          role: 'assistant', 
          text: "I'm having trouble connecting. Try again in a moment!" 
        }
      ]);
    } finally {
      setChatLoading(false);
      setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }
  };

  // Focus score from last 7 days
  const now = new Date();
  const weekEntries = Object.entries(weekly).filter(([dateStr]) => {
    const d = new Date(dateStr);
    const cutoff = new Date(now); cutoff.setDate(now.getDate() - 7);
    return d >= cutoff;
  });
  const weekTotal = weekEntries.reduce((a, [, v]) => a + (v.total || 0), 0);
  const weekFocused = weekEntries.reduce((a, [, v]) => a + (v.focused || 0), 0);
  const focusScore = weekTotal > 0 ? Math.round((weekFocused / weekTotal) * 100) : 0;

  // Weekly mini chart (last 5 weekdays)
  const last5 = Array.from({ length: 5 }, (_, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() - 4 + i);
    const key = d.toISOString().split('T')[0];
    const data = weekly[key] || { focused: 0, total: 0 };
    const label = d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase().slice(0, 3);
    const pct = data.total > 0 ? (data.focused / data.total) : 0;
    return { label, pct };
  });
  const maxPct = Math.max(...last5.map(d => d.pct), 0.01);

  const heatmapDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() - 6 + i);
    const key = d.toISOString().split('T')[0];
    const label = d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase().slice(0, 3);
    
    // Use AI insights heatmap if available, fallback to weekly data
    const slotData = aiInsights?.metrics?.heatmapData?.[key];
    const dayData = weekly[key] || { focused: 0, distracted: 0, total: 0 };
    
    const getSlotHeat = (score) => {
      if (score === undefined || score === null) return 'none';
      if (score >= 70) return 'high';
      if (score >= 40) return 'mid';
      if (score >= 1) return 'low';
      return 'distraction';
    };

    return {
      label,
      slots: {
        Morning: getSlotHeat(slotData?.morning),
        Afternoon: getSlotHeat(slotData?.afternoon),
        Evening: getSlotHeat(slotData?.evening),
        Night: getSlotHeat(slotData?.night),
      },
      scores: {
        Morning: slotData?.morning ?? null,
        Afternoon: slotData?.afternoon ?? null,
        Evening: slotData?.evening ?? null,
        Night: slotData?.night ?? null,
      },
      focused: dayData.focused,
      total: dayData.total,
    };
  });

  const heatColor = (heat) => {
    if (heat === 'high') return { backgroundColor: 'rgba(74,225,118,0.6)' };
    if (heat === 'mid') return { backgroundColor: 'rgba(74,225,118,0.25)' };
    if (heat === 'low') return { backgroundColor: 'rgba(245,158,11,0.25)' };
    if (heat === 'distraction') return { backgroundColor: 'rgba(255,180,171,0.4)' };
    return { backgroundColor: 'var(--color-surface-high)' };
  };

  // AI tips: pull from backend insights[] or use computed ones
  const backendTips = today?.insights || [];
  const computedTips = [
    focusScore >= 80 ? "You're in the top 20% of focused users this week — keep it up! 🚀" : null,
    weekTotal > 3600 ? `You've tracked ${fmtDuration(weekTotal)} this week. Consider scheduling more deep work blocks.` : null,
    weekFocused > 0 && weekFocused < weekTotal * 0.5 ? "More than half your time is distracted. Try Pomodoro: 25 min focus, 5 min break." : null,
  ].filter(Boolean);
  const allTips = [...backendTips, ...computedTips].slice(0, 3);

  const insightCards = aiInsights?.aiInsights?.insights?.length === 3
    ? aiInsights.aiInsights.insights
    : [
      {
        type: 'pattern',
        title: today?.distractedTime > today?.focusedTime ? 'High Distraction Today' : 'Focus Maintained',
        description: today?.distractedTime > 0
          ? `You spent ${fmtDuration(today.distractedTime)} distracted today. Consider blocking distracting sites during focus blocks.`
          : 'Your distraction levels look great today! Keep up the deep work.',
        tag: today?.distractedTime > today?.focusedTime ? 'Action recommended' : 'Keep it up!'
      },
      {
        type: 'recommendation', 
        title: 'Weekly Focus Summary',
        description: weekTotal > 0
          ? `This week: ${fmtDuration(weekFocused)} focused out of ${fmtDuration(weekTotal)} total (${focusScore}% score).`
          : 'Start tracking to see weekly patterns. Install the extension and browse with FocusBuddy!',
        tag: focusScore >= 70 ? 'Optimal efficiency' : 'Growth opportunity'
      },
      {
        type: 'suggestion',
        title: focusScore >= 70 ? 'Keep the Momentum!' : 'Try a Pomodoro Session',
        description: focusScore >= 70
          ? "You're performing above average. Your focus sessions are effective. Consider adding a review block at end of day."
          : "Research shows 25-minute focused sprints with 5-minute breaks improve output by up to 32%.",
        tag: 'Quick improvement tip'
      }
    ];

  const cardBorderColor = (type) => {
    if (type === 'pattern') return 'var(--color-error)';
    if (type === 'recommendation') return '#f59e0b';
    return 'var(--color-primary)';
  };

  const cardTagColor = (type) => {
    if (type === 'pattern') 
      return { bg: 'rgba(255,180,171,0.1)', text: 'var(--color-error)', label: 'PATTERN DETECTED' };
    if (type === 'recommendation') 
      return { bg: 'rgba(245,158,11,0.1)', text: '#f59e0b', label: 'RECOMMENDATION' };
    return { bg: 'rgba(56,189,248,0.1)', text: 'var(--color-primary)', label: 'AI SUGGESTION' };
  };

  const timeSinceAnalyzed = lastAnalyzed
    ? (() => {
        const diffMs = Date.now() - lastAnalyzed.getTime();
        const diffMins = Math.round(diffMs / 60_000);
        return diffMins < 1 ? 'Just now' : `${diffMins} min ago`;
      })()
    : 'Loading...';

  return (
    <div className="bg-theme text-on-surface min-h-screen font-body app-shell overflow-x-clip">
      <Sidebar />

      {/* TopNavBar */}
      <TopNavBar />

      <main className="app-main pt-24 px-6 md:px-10 pb-12 min-h-screen">
        <div className="max-w-[1600px] mx-auto">
        {userLoading ? (
           <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-sky-400"></div></div>
        ) : user?.plan !== 'premium' ? (
          <div className="flex flex-col items-center justify-center mt-32 text-center max-w-md mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6 shadow-2xl shadow-sky-500/20" style={{ backgroundColor: 'rgba(56,189,248,0.1)' }}>
              <span className="material-symbols-outlined text-4xl font-bold" style={{ color: 'var(--color-primary)' }}>lock</span>
            </div>
            <h2 className="text-4xl font-extrabold text-on-surface mb-4 font-headline tracking-tight">Premium Feature</h2>
            <p className="text-on-secondary-container mb-8 leading-relaxed text-base">Your AI Insights act as a personal focus coach, analyzing your daily patterns to provide actionable feedback. Upgrade to Premium to unlock this feature.</p>
            <Link to="/settings" className="px-8 py-3.5 rounded-xl font-bold text-sm transition-all hover:brightness-110 shadow-lg shadow-sky-500/20" style={{ backgroundColor: 'var(--color-primary)', color: 'white' }}>
              Upgrade to Premium →
            </Link>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="flex justify-between items-end mb-12">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight text-on-surface flex items-center gap-3 font-headline">
              AI Insights
              <span className="material-symbols-outlined text-primary text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>colors_spark</span>
            </h1>
            <p className="text-on-secondary-container mt-2 font-body text-lg">Powered by behavior analysis · auto-updates every 2 minutes</p>
          </div>
          <button
            onClick={handleRefresh}
            className="flex items-center gap-2 text-on-secondary-container text-sm font-medium card px-4 py-2 rounded-full hover:brightness-110 transition-all"
          >
            <span className="material-symbols-outlined text-sm">history</span>
            Last analyzed: {timeSinceAnalyzed}
          </button>
        </div>

        {/* Focus Score Banner */}
        <section className="mb-8">
          <div className="card rounded-2xl p-8 flex flex-col md:flex-row justify-between items-center gap-8 relative overflow-hidden group">
            <div className="absolute -top-24 -right-24 w-64 h-64 bg-primary/5 rounded-full blur-3xl group-hover:bg-primary/10 transition-colors duration-700"></div>
            <div className="flex-1">
              <p className="text-on-secondary-container font-semibold tracking-wider uppercase text-xs mb-2">Weekly Performance</p>
              <h2 className="text-2xl font-bold text-on-surface mb-6 font-headline">Your Focus Score This Week</h2>
              <div className="flex items-baseline gap-4">
                <span
                  className="text-8xl font-black tracking-tighter"
                  style={{ color: focusScore >= 70 ? '#38bdf8' : focusScore >= 40 ? '#f59e0b' : '#ffb4ab' }}
                >
                  {loading ? '—' : focusScore}
                </span>
                <div className="flex flex-col">
                  <span className="text-sm font-bold flex items-center gap-1" style={{ color: focusScore >= 50 ? 'var(--color-success)' : 'var(--color-error)' }}>
                    <span className="material-symbols-outlined text-sm">{focusScore >= 50 ? 'trending_up' : 'trending_down'}</span>
                    {focusScore >= 80 ? 'Excellent!' : focusScore >= 60 ? 'Good progress' : focusScore >= 40 ? 'Room for growth' : 'Needs attention'}
                  </span>
                  <span className="text-xs text-on-secondary-container mt-1">Based on {fmtDuration(weekTotal)} tracked</span>
                </div>
              </div>
            </div>

            {/* Mini weekly chart */}
            <div className="w-full md:w-1/2 flex flex-col items-end">
              <div className="w-full h-32 flex items-end justify-between gap-2 px-4">
                {last5.map(({ label, pct }) => {
                  const barH = maxPct > 0 ? Math.max(Math.round((pct / maxPct) * 100), 4) : 4;
                  return (
                    <div key={label} className="flex-1 rounded-t-lg relative group/bar" style={{ height: `${barH}%`, backgroundColor: 'var(--color-surface-highest)' }}>
                      <div
                        className="absolute bottom-0 w-full rounded-t-lg transition-all duration-500"
                        style={{ height: `${barH}%`, backgroundColor: `rgba(56,189,248,${0.3 + pct * 0.7})` }}
                      ></div>
                      <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[10px] font-bold text-on-secondary-container">{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Insight Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {aiLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="card rounded-xl p-8 h-48 animate-pulse bg-surface-high/50 flex flex-col gap-4">
                <div className="w-24 h-4 bg-on-surface/10 rounded"></div>
                <div className="w-3/4 h-6 bg-on-surface/10 rounded"></div>
                <div className="w-full h-12 bg-on-surface/10 rounded"></div>
              </div>
            ))
          ) : (
            insightCards.map((card, i) => {
              const colors = cardTagColor(card.type);
              return (
                <div key={i} 
                  className="card rounded-xl p-6 border-l-4 hover:brightness-110 transition-all duration-300"
                  style={{ borderLeftColor: cardBorderColor(card.type) }}>
                  <div className="flex justify-between items-start mb-4">
                    <span className="text-[10px] font-bold px-2 py-1 rounded tracking-widest uppercase"
                      style={{ backgroundColor: colors.bg, color: colors.text }}>
                      {colors.label}
                    </span>
                    <span className="text-[10px] text-on-secondary-container flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs">
                        {aiInsights ? 'bolt' : 'schedule'}
                      </span>
                      {aiInsights ? 'Groq AI' : timeSinceAnalyzed}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-on-surface mb-3 font-headline">
                    {card.title}
                  </h3>
                  <p className="text-on-secondary-container text-sm leading-relaxed mb-4">
                    {card.description}
                  </p>
                  <div className="pt-4 border-t border-outline-variant/10 flex items-center text-xs font-bold gap-2"
                    style={{ color: cardBorderColor(card.type) }}>
                    <span className="material-symbols-outlined text-sm">lightbulb</span>
                    {card.tag}
                  </div>
                </div>
              );
            })
          )}
        </section>

        {/* Focus Heatmap */}
        <section className="mb-12">
          <div className="card rounded-2xl p-8">
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-xl font-bold text-on-surface font-headline">Focus Heatmap — Last 7 Days</h2>
              <div className="flex items-center gap-4 text-xs font-medium text-on-secondary-container">
                <span className="flex items-center gap-1"><div className="w-3 h-3 rounded-sm" style={{ backgroundColor: 'rgba(74,225,118,0.6)' }}></div> High</span>
                <span className="flex items-center gap-1"><div className="w-3 h-3 rounded-sm" style={{ backgroundColor: 'rgba(74,225,118,0.25)' }}></div> Mod</span>
                <span className="flex items-center gap-1"><div className="w-3 h-3 rounded-sm" style={{ backgroundColor: 'var(--color-surface-high)' }}></div> Low</span>
                <span className="flex items-center gap-1"><div className="w-3 h-3 rounded-sm" style={{ backgroundColor: 'rgba(255,180,171,0.3)' }}></div> Distraction</span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <div className="flex gap-3 min-w-max">
                {heatmapDays.map((day) => (
                  <div key={day.label} className="flex flex-col items-center gap-3">
                    <div className="text-[10px] font-bold text-center text-on-secondary-container">{day.label}</div>
                    {['Morning', 'Afternoon', 'Evening', 'Night'].map((slot) => (
                      <div
                        key={slot}
                        className="h-12 w-16 rounded-lg transition-all hover:scale-105 cursor-default"
                        style={heatColor(day.slots[slot])}
                        title={
                          day.scores[slot] !== null
                            ? `${day.label} ${slot} — Focus: ${day.scores[slot]}%`
                            : `${day.label} ${slot} — No data`
                        }
                      ></div>
                    ))}
                  </div>
                ))}
                <div className="flex flex-col gap-3 pl-2">
                  <div className="h-4"></div>
                  {['Morning', 'Afternoon', 'Evening', 'Night'].map(slot => (
                    <div key={slot} className="h-12 flex items-center text-xs font-bold text-on-secondary-container">{slot}</div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* AI Coach Chat */}
        <section className="mb-12">
          <div className="flex items-center gap-3 mb-6">
            <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>smart_toy</span>
            <h2 className="text-xl font-bold text-on-surface font-headline">Chat with your Focus Coach</h2>
          </div>

          <div className="card rounded-2xl p-6">
            {/* Suggested questions */}
            <div className="flex flex-wrap gap-2 mb-4">
              {[
                "Why is my focus score low?",
                "What's my best focus time?",
                "How can I reduce distractions?",
                "Give me a Pomodoro plan"
              ].map(q => (
                <button key={q}
                  onClick={() => setChatInput(q)}
                  className="text-xs px-3 py-1.5 rounded-full font-medium transition-all hover:brightness-110"
                  style={{ 
                    backgroundColor: 'rgba(56,189,248,0.1)',
                    color: 'var(--color-primary)',
                    border: '1px solid rgba(56,189,248,0.2)'
                  }}>
                  {q}
                </button>
              ))}
            </div>

            {/* Chat messages */}
            <div className="rounded-xl p-4 h-80 overflow-y-auto flex flex-col gap-3 mb-4" style={{ backgroundColor: 'var(--color-surface-high)' }}>
              {chatMessages.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className="max-w-[80%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed"
                    style={{
                      backgroundColor: msg.role === 'user' ? 'var(--color-primary)' : 'var(--color-surface-highest)',
                      color: msg.role === 'user' ? 'white' : 'var(--color-on-surface)',
                      borderRadius: msg.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px'
                    }}>
                    {msg.text}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex justify-start">
                  <div className="px-4 py-3 rounded-2xl" style={{ backgroundColor: 'var(--color-surface-highest)' }}>
                    <div className="flex gap-1 items-center">
                      {[0, 1, 2].map(i => (
                        <div key={i} className="w-2 h-2 rounded-full animate-bounce"
                          style={{ backgroundColor: 'var(--color-primary)', animationDelay: `${i * 0.15}s` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Input bar */}
            <div className="flex gap-3">
              <input
                type="text"
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') sendChatMessage(); }}
                placeholder="Ask your focus coach anything..."
                className="flex-1 px-4 py-3 rounded-xl text-sm outline-none transition-all"
                style={{
                  backgroundColor: 'var(--color-surface-high)',
                  color: 'var(--color-on-surface)',
                  border: '1px solid var(--color-border-faint)'
                }}
              />
              <button
                onClick={sendChatMessage}
                disabled={chatLoading || !chatInput.trim()}
                className="px-5 py-3 rounded-xl font-bold text-sm transition-all hover:brightness-110 disabled:opacity-40"
                style={{ backgroundColor: 'var(--color-primary)', color: 'white' }}
              >
                <span className="material-symbols-outlined text-sm">send</span>
              </button>
            </div>
          </div>
        </section>
          </>
        )}
        </div>
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}
