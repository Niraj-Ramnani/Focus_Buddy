import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Sidebar from '../components/Sidebar';
import TopNavBar from '../components/TopNavBar';
import Footer from '../components/Footer';
import { getJSON, fmtDuration } from '../utils/api';
import { useCurrentUser } from '../hooks/useCurrentUser';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  LabelList,
} from 'recharts';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const GOAL_SECONDS = 6 * 3600;

function fmtHMS(secs) {
  const s = Math.max(0, Math.floor(secs || 0));
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${h}:${m}:${ss}`;
}

function fmtHoursTick(seconds) {
  const h = Math.floor((seconds || 0) / 3600);
  const m = Math.floor(((seconds || 0) % 3600) / 60);
  return h > 0 ? `${h}h${m > 0 ? ` ${m}m` : ''}` : `${m}m`;
}

function fmtRelativeTime(ts) {
  if (!ts) return 'just now';
  const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diff < 5) return 'just now';
  if (diff < 60) return `${diff}s ago`;
  const mins = Math.floor(diff / 60);
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function useAnimatedNumber(target, options = {}) {
  const { firstLoadDuration = 1200, updateDuration = 700, fromZeroOnFirstLoad = true } = options;
  const initial = fromZeroOnFirstLoad ? 0 : Number(target || 0);
  const [value, setValue] = useState(initial);
  const firstDone = useRef(false);
  const currentRef = useRef(initial);

  useEffect(() => {
    currentRef.current = value;
  }, [value]);

  useEffect(() => {
    const end = Number(target || 0);
    const start = currentRef.current;
    if (start === end) {
      if (!firstDone.current) firstDone.current = true;
      return;
    }
    const duration = firstDone.current ? updateDuration : firstLoadDuration;
    let rafId;
    const startedAt = performance.now();
    const step = (now) => {
      const p = Math.min((now - startedAt) / duration, 1);
      const eased = easeOutCubic(p);
      setValue(start + (end - start) * eased);
      if (p < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        firstDone.current = true;
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, firstLoadDuration, updateDuration]);

  return value;
}

function ServerAnchoredTimer({ elapsedSeconds, isPaused, syncedAt }) {
  const [display, setDisplay] = useState(fmtHMS(elapsedSeconds));
  useEffect(() => {
    if (isPaused) {
      setDisplay(fmtHMS(elapsedSeconds));
      return;
    }
    const tick = () => {
      const extra = (Date.now() - syncedAt) / 1000;
      setDisplay(fmtHMS(elapsedSeconds + extra));
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [elapsedSeconds, isPaused, syncedAt]);
  return <span>{display}</span>;
}

function formatSessionTime(date) {
  if (!date) return '—';
  return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getInsightType(text) {
  const t = (text || '').toLowerCase();
  if (t.includes('distract') || t.includes('reduce')) return 'warning';
  if (t.includes('break') || t.includes('rest')) return 'break';
  if (t.includes('suggest') || t.includes('recommend')) return 'ai';
  return 'tip';
}

function buildInsightCards(rawInsights) {
  const styleMap = {
    warning: { title: 'High Distraction Detected', icon: 'warning', left: '#DC2626', bg: 'rgba(220,38,38,0.1)', fg: '#DC2626' },
    tip: { title: 'Great Work!', icon: 'auto_awesome', left: '#16A34A', bg: 'rgba(22,163,74,0.1)', fg: '#16A34A' },
    ai: { title: 'AI Suggestion', icon: 'psychology', left: '#7C3AED', bg: 'rgba(124,58,237,0.1)', fg: '#7C3AED' },
    break: { title: 'Time for a Break', icon: 'coffee', left: '#D97706', bg: 'rgba(217,119,6,0.12)', fg: '#D97706' },
  };
  const unique = [];
  const seenTypes = new Set();
  for (const insight of rawInsights || []) {
    const type = getInsightType(insight);
    if (seenTypes.has(type)) continue;
    seenTypes.add(type);
    unique.push({ type, text: insight, ...styleMap[type] });
    if (unique.length >= 3) break;
  }
  return unique;
}

// ScoreRing moved to TopNavBar

function WeeklyTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const val = payload[0].value || 0;
  return (
    <div className="card p-2 rounded-lg text-xs">
      {`${label}: ${fmtDuration(val)} focused`}
    </div>
  );
}

export default function Dashboard() {
  const { user } = useCurrentUser();
  const [stats, setStats] = useState(null);
  const [weekly, setWeekly] = useState({});
  const [websites, setWebsites] = useState([]);
  const [sessionStatus, setSessionStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);
  const [sessionError, setSessionError] = useState('');
  const [extensionReconnectLoading, setExtensionReconnectLoading] = useState(false);
  const [dismissedInsightTypes, setDismissedInsightTypes] = useState(new Set());
  const [showTipBar, setShowTipBar] = useState(true);
  const [tipIndex, setTipIndex] = useState(0);
  const [aiInsights, setAiInsights] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  const fetchAll = useCallback(async (silent = false) => {
    try {
      if (!silent) setIsRefreshing(true);
      const [todayData, weeklyData, websiteData] = await Promise.all([
        getJSON('/api/dashboard/today'),
        getJSON('/api/dashboard/weekly'),
        getJSON('/api/dashboard/websites'),
      ]);
      setStats(todayData);
      setWeekly(weeklyData);
      setWebsites(Array.isArray(websiteData) ? websiteData : []);
      setLastUpdatedAt(Date.now());
    } catch (err) {
      console.error('Dashboard fetch error:', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  const syncSession = useCallback(async () => {
    try {
      const data = await getJSON('/api/session/active');
      if (data && data._id) {
        setSessionStatus({
          id: data._id,
          startTime: data.startTime,
          isPaused: data.isPaused,
          elapsedSeconds: data.elapsedSeconds || 0,
          pausedSeconds: data.pausedSeconds || 0,
        });
      } else {
        setSessionStatus(null);
      }
    } catch (err) {
      setSessionError('Could not sync extension session status.');
      console.error('Session sync error:', err);
    }
  }, []);

  const fetchAiInsights = useCallback(async () => {
    setAiLoading(true);
    try {
      const data = await getJSON('/api/ai/insights');
      setAiInsights(data);
    } catch (err) {
      console.error('AI insights error:', err);
    } finally {
      setAiLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
    fetchAiInsights();
    syncSession();
    const statsInterval = setInterval(() => { fetchAll(false); fetchAiInsights(); }, 20_000);
    const sessionInterval = setInterval(syncSession, 1_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        fetchAll(false);
        fetchAiInsights();
        syncSession();
      }
    };
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(statsInterval);
      clearInterval(sessionInterval);
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [fetchAll, fetchAiInsights, syncSession]);

  useEffect(() => {
    const id = setInterval(() => {
      const token = localStorage.getItem('focusbuddy_token');
      if (token) {
        window.postMessage({ type: 'FOCUS_BUDDY_ACTION', action: 'SET_TOKEN', token }, '*');
      }
    }, 5000);
    return () => clearInterval(id);
  }, []);

  const currentTips = stats?.insights?.length ? stats.insights : [];
  useEffect(() => {
    if (!currentTips.length) return undefined;
    const id = setInterval(() => {
      setTipIndex((prev) => (prev + 1) % currentTips.length);
    }, 30_000);
    return () => clearInterval(id);
  }, [currentTips]);

  const today = new Date();
  const weekData = DAYS.map((day, idx) => {
    const d = new Date(today);
    d.setDate(today.getDate() - today.getDay() + idx);
    const key = d.toISOString().split('T')[0];
    const val = weekly[key] || { focused: 0 };
    const focused = val.focused || 0;
    return {
      day,
      focused,
      focusedDisplay: focused > 0 ? focused : 60,
      isToday: idx === today.getDay(),
    };
  });
  const allZeroWeek = weekData.every((d) => d.focused === 0);

  const totalTime = stats?.totalTime || 0;
  const focusedTime = stats?.focusedTime || 0;
  const distractedTime = stats?.distractedTime || 0;
  const focusPct = totalTime > 0 ? Math.round((focusedTime / totalTime) * 100) : 0;

  const aTotal = useAnimatedNumber(totalTime, { firstLoadDuration: 1200, updateDuration: 700, fromZeroOnFirstLoad: true });
  const aFocused = useAnimatedNumber(focusedTime, { firstLoadDuration: 1200, updateDuration: 700, fromZeroOnFirstLoad: true });
  const aDistracted = useAnimatedNumber(distractedTime, { firstLoadDuration: 1200, updateDuration: 700, fromZeroOnFirstLoad: true });
  const aFlow = useAnimatedNumber(focusPct, { firstLoadDuration: 1200, updateDuration: 700, fromZeroOnFirstLoad: true });

  const topSite = websites?.[0];
  const sessionIsRunning = !!sessionStatus && !sessionStatus.isPaused;
  const siteLabel = topSite?.domain || 'No active site';
  const siteClass = topSite?.classification === 'distracted' ? 'DISTRACTED' : 'FOCUSED';

  const cardBorderColor = useCallback((type) => {
    if (type === 'pattern') return 'var(--color-error)';
    if (type === 'recommendation') return '#f59e0b';
    return 'var(--color-primary)';
  }, []);

  const cardTagColor = useCallback((type) => {
    if (type === 'pattern') return { bg: 'rgba(255,180,171,0.1)', text: 'var(--color-error)', label: 'PATTERN DETECTED' };
    if (type === 'recommendation') return { bg: 'rgba(245,158,11,0.1)', text: '#f59e0b', label: 'RECOMMENDATION' };
    return { bg: 'rgba(56,189,248,0.1)', text: 'var(--color-primary)', label: 'AI SUGGESTION' };
  }, []);

  const insightCards = useMemo(() => {
    return aiInsights?.aiInsights?.insights?.length === 3
      ? aiInsights.aiInsights.insights
      : [
          {
            type: 'pattern',
            title: stats?.distractedTime > stats?.focusedTime ? 'High Distraction Today' : 'Focus Maintained',
            description: stats?.distractedTime > 0
              ? `You spent ${fmtDuration(stats.distractedTime)} distracted today. Consider blocking distracting sites.`
              : 'Your distraction levels look great today! Keep up the deep work.',
            tag: stats?.distractedTime > stats?.focusedTime ? 'Action recommended' : 'Keep it up!'
          },
          {
            type: 'recommendation',
            title: 'Daily Summary',
            description: stats?.totalTime > 0
              ? `Today: ${fmtDuration(stats?.focusedTime)} focused out of ${fmtDuration(stats?.totalTime)} total.`
              : 'Start tracking to see daily patterns. Install the extension!',
            tag: 'Daily progress'
          },
          {
            type: 'suggestion',
            title: 'Try a Pomodoro Session',
            description: "Research shows 25-minute sprints with 5-minute breaks improve output by up to 32%.",
            tag: 'Quick tip'
          }
        ];
  }, [aiInsights, stats]);

  const visibleInsights = insightCards.filter((ins) => !dismissedInsightTypes.has(ins.type));

  const formatTableTime = (seconds) => {
    if (seconds === 0) return null;
    if (seconds < 60) return '< 1m';
    return fmtDuration(seconds);
  };

  const maxSiteTime = websites.length ? Math.max(...websites.map((w) => w.timeSpent || 0), 1) : 1;
  const rotatingTip = currentTips.length ? currentTips[tipIndex % currentTips.length] : null;
  const extensionDisconnected = !loading && !sessionStatus && totalTime === 0 && websites.length === 0;

  const retryExtensionLogin = async () => {
    setExtensionReconnectLoading(true);
    try {
      const token = localStorage.getItem('focusbuddy_token');
      if (!token) return;
      window.postMessage({ type: 'FOCUS_BUDDY_ACTION', action: 'SET_TOKEN', token }, '*');
      window.postMessage({ type: 'FOCUS_BUDDY_ACTION', action: 'FORCE_SYNC' }, '*');
      setTimeout(() => syncSession(), 800);
    } finally {
      setTimeout(() => setExtensionReconnectLoading(false), 1200);
    }
  };

  return (
    <div className="bg-theme text-on-surface font-body app-shell">
      <Sidebar />
      <TopNavBar />
      <style>{`
        @keyframes pulseLive { 0%,100%{opacity:1} 50%{opacity:.4} }
        .live-pulse { animation: pulseLive 1.2s infinite; }
        .insight-fade { animation: fadeOut .25s ease; }
        @keyframes fadeOut { from {opacity:1; transform: translateY(0)} to {opacity:0; transform: translateY(-4px)} }
      `}</style>

      <main className="app-main pt-24 px-6 md:px-10 pb-12 min-h-screen">
        <div className="max-w-[1600px] mx-auto">
        <header className="mb-6 flex flex-col md:flex-row justify-between md:items-end gap-5">
          <div>
            <h2 className="text-[32px] leading-tight font-bold tracking-tight text-on-surface mb-2">Deep Focus Overview</h2>
            <p className="text-[14px] text-on-surface-muted">
              {user ? `Welcome back, ${user.name}!` : 'Welcome back.'}
            </p>
            <div className="flex items-center gap-2 mt-2 text-xs text-on-surface-faint">
              {isRefreshing && <span className="material-symbols-outlined animate-spin text-[14px]">refresh</span>}
              <span>Last updated: {fmtRelativeTime(lastUpdatedAt)}</span>
            </div>
          </div>
        </header>

        {showTipBar && rotatingTip && (
          <div className="mb-6 rounded-[10px] border px-4 py-3 flex items-center justify-between gap-3 overflow-hidden" style={{ backgroundColor: 'var(--color-primary-light)', borderColor: '#BFDBFE' }}>
            <p className="text-[13px] truncate" style={{ color: '#1E40AF' }}>
              <span className="font-bold mr-2">✦ AI Tip:</span>{rotatingTip}
            </p>
            <button className="text-on-surface-faint hover:text-on-surface" onClick={() => setShowTipBar(false)}>×</button>
          </div>
        )}

        {sessionError && (
          <div className="mb-6 p-4 bg-red-900/20 text-red-400 rounded-xl text-sm font-medium border border-red-500/20">{sessionError}</div>
        )}

        {extensionDisconnected && (
          <div className="mb-6 rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3" style={{ borderColor: '#334155', backgroundColor: 'rgba(30,41,59,0.35)' }}>
            <p className="text-sm" style={{ color: '#cbd5e1' }}>
              Extension not connected. Please login again from the FocusBuddy extension popup.
            </p>
            <button
              onClick={retryExtensionLogin}
              disabled={extensionReconnectLoading}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-60"
              style={{ backgroundColor: '#2563EB' }}
            >
              {extensionReconnectLoading ? 'Retrying…' : 'Login Again'}
            </button>
          </div>
        )}

        <div className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6 mb-6 ${extensionDisconnected ? 'blur-[2px] opacity-50 pointer-events-none select-none' : ''}`}>
          <div className="card rounded-xl p-6 relative overflow-hidden min-w-[200px]">
            <div className="absolute left-0 right-0 top-0 h-1" style={{ backgroundColor: 'var(--color-primary)' }} />
            <p className="text-on-surface-faint text-[11px] font-semibold uppercase tracking-[0.14em] mb-1">TOTAL TIME</p>
            <h3 className="font-bold text-on-surface leading-tight whitespace-nowrap" style={{ fontSize: 'clamp(28px, 3vw, 36px)' }}>{loading ? '—' : fmtDuration(aTotal)}</h3>
            <p className="text-[12px] mt-2" style={{ color: 'var(--color-primary)' }}>Activity today</p>
          </div>

          <div className="card rounded-xl p-6 relative overflow-hidden min-w-[200px]" style={{ backgroundColor: 'var(--color-success-bg)' }}>
            <div className="absolute left-0 right-0 top-0 h-1" style={{ backgroundColor: 'var(--color-success)' }} />
            <p className="text-on-surface-faint text-[11px] font-semibold uppercase tracking-[0.14em] mb-1">FOCUSED TIME</p>
            <h3 className="font-bold leading-tight whitespace-nowrap" style={{ color: 'var(--color-success)', fontSize: 'clamp(28px, 3vw, 36px)' }}>{loading ? '—' : fmtDuration(aFocused)}</h3>
            <p className="text-[12px] mt-2" style={{ color: 'var(--color-success)' }}>Deep work session</p>
          </div>

          <div className="card rounded-xl p-6 relative overflow-hidden min-w-[200px]" style={{ backgroundColor: 'var(--color-error-bg)' }}>
            <div className="absolute left-0 right-0 top-0 h-1" style={{ backgroundColor: 'var(--color-error)' }} />
            <p className="text-on-surface-faint text-[11px] font-semibold uppercase tracking-[0.14em] mb-1">DISTRACTED TIME</p>
            <h3 className="font-bold leading-tight whitespace-nowrap" style={{ color: 'var(--color-error)', fontSize: 'clamp(28px, 3vw, 36px)' }}>{loading ? '—' : fmtDuration(aDistracted)}</h3>
            <p className="text-[12px] mt-2" style={{ color: 'var(--color-error)' }}>Non-productive</p>
          </div>

          <div className="card rounded-xl p-6 relative overflow-hidden min-w-[200px]" style={{ backgroundColor: 'var(--color-accent-light)', borderColor: '#DDD6FE' }}>
            <div className="absolute left-0 right-0 top-0 h-1" style={{ backgroundColor: '#7C3AED' }} />
            <p className="text-on-surface-faint text-[11px] font-semibold uppercase tracking-[0.14em] mb-1">FLOW BALANCE</p>
            <div className="flex items-center justify-between">
              <h3 className="font-bold leading-tight whitespace-nowrap" style={{ color: '#7C3AED', fontSize: 'clamp(28px, 3vw, 36px)' }}>{Math.round(aFlow)}%</h3>
              <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: 'rgba(124,58,237,0.15)' }}>
                <span className="material-symbols-outlined" style={{ color: '#7C3AED' }}>donut_small</span>
              </div>
            </div>
            <p className="text-[12px] mt-2 text-on-surface-muted">Focused vs total ratio</p>
          </div>
        </div>

        <div className={`grid grid-cols-12 gap-6 ${extensionDisconnected ? 'blur-[2px] opacity-50 pointer-events-none select-none' : ''}`}>
          <div className="col-span-12 lg:col-span-7 card rounded-xl p-6" style={{ minHeight: 200 }}>
            <h4 className="text-[15px] font-semibold text-on-surface mb-6">Weekly Flow Performance</h4>
            <div className="h-[240px] relative">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekData}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                  <XAxis dataKey="day" tick={{ fill: 'var(--color-on-surface-muted)', fontSize: 11 }} />
                  <YAxis tickFormatter={fmtHoursTick} tick={{ fill: 'var(--color-on-surface-muted)', fontSize: 11 }} />
                  <Tooltip content={<WeeklyTooltip />} />
                  <ReferenceLine y={Math.max(...weekData.map(d => d.focusedDisplay)) + 3600} stroke="transparent" /> 
                  <Bar dataKey="focusedDisplay" radius={[6, 6, 0, 0]}>
                    {weekData.map((entry) => (
                      <Cell key={entry.day} fill={entry.focused === 0 ? '#E2E8F0' : entry.isToday ? '#3B82F6' : '#2563EB'} />
                    ))}
                    <LabelList dataKey="isToday" content={(props) => (props.value ? <text x={props.x + props.width / 2} y={props.y - 8} textAnchor="middle" fill="var(--color-on-surface-muted)" fontSize="10">Today</text> : null)} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              {allZeroWeek && (
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="material-symbols-outlined text-on-surface-faint mb-2">bar_chart</span>
                  <p className="text-sm text-on-surface-muted text-center">No data yet — start tracking with the extension</p>
                </div>
              )}
            </div>
          </div>

          <div className="col-span-12 lg:col-span-5 card rounded-xl p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h4 className="font-headline font-bold text-xl text-on-surface">Extension Session</h4>
                <p className="text-on-surface-muted text-sm">Connect your Chrome extension to track your live focus.</p>
              </div>
              {sessionIsRunning && (
                <span className="inline-flex items-center gap-2 text-xs font-bold px-3 py-1 rounded-full" style={{ color: '#16A34A', backgroundColor: 'rgba(22,163,74,0.1)' }}>
                  <span className="w-2 h-2 rounded-full bg-green-500 live-pulse" />
                  LIVE
                </span>
              )}
            </div>

            {!sessionStatus ? (
              <div className="flex flex-col items-center text-center py-7 gap-2">
                <span className="material-symbols-outlined text-[48px] text-on-surface-muted">extension</span>
                <p className="font-semibold text-on-surface">No active session</p>
                <p className="text-sm text-on-surface-muted">Open the extension and click Start to begin</p>
                <a href="#" className="mt-3 px-4 py-2 rounded-lg border text-sm font-medium" style={{ borderColor: 'var(--color-primary)', color: 'var(--color-primary)' }}>Install Extension</a>
              </div>
            ) : (
              <>
                <div className="rounded-xl p-3 border mb-4" style={{ backgroundColor: 'var(--color-surface-mid)', borderColor: 'var(--color-border-faint)' }}>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-on-surface-muted mb-1">Live Timer</p>
                  <p className="font-mono font-bold leading-none whitespace-nowrap overflow-hidden text-on-surface" style={{ fontSize: '42px' }}>
                    <ServerAnchoredTimer elapsedSeconds={sessionStatus.elapsedSeconds} isPaused={sessionStatus.isPaused} syncedAt={Date.now()} />
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-[10px] p-3 border" style={{ backgroundColor: 'var(--color-surface-mid)', borderColor: 'var(--color-border-faint)' }}>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-on-surface-muted mb-1">Started</p>
                    <p className="text-base font-bold text-on-surface">{formatSessionTime(sessionStatus.startTime)}</p>
                  </div>
                  <div className="rounded-[10px] p-3 border" style={{ backgroundColor: 'var(--color-surface-mid)', borderColor: 'var(--color-border-faint)' }}>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-on-surface-muted mb-1">Current Site</p>
                    <p className="text-base font-semibold text-on-surface truncate max-w-[120px]" title={siteLabel}>{siteLabel}</p>
                    <span className="inline-flex mt-2 px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ color: siteClass === 'FOCUSED' ? '#16A34A' : '#DC2626', backgroundColor: siteClass === 'FOCUSED' ? 'rgba(22,163,74,0.1)' : 'rgba(220,38,38,0.1)' }}>{siteClass}</span>
                  </div>
                </div>
                <button onClick={syncSession} className="mt-4 text-xs font-bold text-on-surface-muted hover:text-primary-theme uppercase tracking-widest">↺ Refresh Status</button>
              </>
            )}
          </div>

          <div className="col-span-12 lg:col-span-4 space-y-4">
            <div className="flex justify-between items-end mb-2">
              <h4 className="font-headline font-bold text-xl text-on-surface">AI Coach</h4>
              {user?.plan !== 'premium' && <span className="text-[10px] bg-amber-500/10 text-amber-500 font-bold px-2 py-0.5 rounded uppercase tracking-widest flex items-center gap-1"><span className="material-symbols-outlined text-[10px]">lock</span> PREMIUM</span>}
            </div>
            <div className={`space-y-4 ${user?.plan !== 'premium' ? 'blur-[4px] pointer-events-none select-none opacity-70' : ''}`}>
              {aiLoading && !aiInsights ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="card rounded-xl p-4 h-24 animate-pulse bg-surface-high/50 flex flex-col gap-2">
                       <div className="w-16 h-3 bg-on-surface/10 rounded"></div>
                       <div className="w-full h-4 bg-on-surface/10 rounded"></div>
                       <div className="w-2/3 h-4 bg-on-surface/10 rounded"></div>
                    </div>
                  ))
              ) : visibleInsights.length > 0 ? visibleInsights.map((ins, idx) => {
                const colors = cardTagColor(ins.type);
                return (
                  <div key={idx} className="card rounded-xl p-4 relative" style={{ borderLeft: `3px solid ${cardBorderColor(ins.type)}` }}>
                    <button className="absolute right-3 top-2 text-on-surface-faint hover:text-on-surface" onClick={() => setDismissedInsightTypes((prev) => new Set([...prev, ins.type]))}>×</button>
                    <div className="mb-2">
                       <span className="text-[9px] font-bold px-1.5 py-0.5 rounded tracking-widest uppercase"
                          style={{ backgroundColor: colors.bg, color: colors.text }}>
                          {colors.label}
                       </span>
                    </div>
                    <div>
                      <p className="font-bold text-sm text-on-surface mb-1">{ins.title}</p>
                      <p className="text-[13px] text-on-surface-muted leading-relaxed">{ins.description}</p>
                    </div>
                  </div>
                );
              }) : (
                <div className="card rounded-xl p-6 text-center">
                  <p className="text-on-surface-muted text-sm">Start tracking to see personalized insights.</p>
                </div>
              )}
            </div>
          </div>

          <div className="col-span-12 lg:col-span-8 card rounded-xl p-8">
            <div className="flex justify-between items-center mb-6">
              <h4 className="font-headline font-bold text-xl text-on-surface">Website Usage Analysis</h4>
              <button className="text-primary-theme text-xs font-bold uppercase tracking-widest hover:underline" onClick={() => fetchAll(false)}>↻ Refresh</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-on-surface-faint text-[10px] uppercase font-bold tracking-widest">
                    <th className="pb-4 px-2">Domain</th>
                    <th className="pb-4 px-2">Time Spent</th>
                    <th className="pb-4 px-2">Category</th>
                    <th className="pb-4 px-2">Status</th>
                  </tr>
                </thead>
                <tbody className="text-sm">
                  {websites.length > 0 ? websites.slice(0, 10).map((row, i) => {
                    const pct = Math.round(((row.timeSpent || 0) / maxSiteTime) * 100);
                    const label = formatTableTime(row.timeSpent || 0);
                    const focused = row.classification === 'focused';
                    return (
                      <tr key={`${row.domain}-${i}`} className="hover:bg-surface-mid transition-colors rounded-lg group">
                        <td className="py-4 px-2">
                          <div className="flex items-center gap-3">
                            <div className="w-7 h-7 rounded-[6px] bg-surface-high flex items-center justify-center overflow-hidden text-xs font-bold text-on-surface-muted">
                              <img
                                src={`https://www.google.com/s2/favicons?domain=${row.domain}&sz=32`}
                                alt=""
                                className="w-7 h-7"
                                onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.parentElement.textContent = (row.domain || '?').slice(0, 1).toUpperCase(); }}
                              />
                            </div>
                            <span className="font-semibold text-on-surface">{row.domain}</span>
                          </div>
                        </td>
                        <td className="py-4 px-2 text-on-surface-muted">
                          {label ? label : <span className="text-on-surface-faint">—</span>}
                          <div className="mt-2 h-[3px] rounded-[2px]" style={{ backgroundColor: '#F3F4F6' }}>
                            <div className="h-[3px] rounded-[2px]" style={{ width: `${pct}%`, backgroundColor: focused ? '#2563EB' : '#DC2626' }} />
                          </div>
                        </td>
                        <td className="py-4 px-2">
                          <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase" style={focused ? { backgroundColor: 'rgba(56,189,248,0.1)', color: '#38bdf8' } : { backgroundColor: 'rgba(220,38,38,0.1)', color: '#DC2626' }}>
                            {row.classification || 'unknown'}
                          </span>
                        </td>
                        <td className="py-4 px-2">
                          <span className="material-symbols-outlined text-lg" style={{ color: focused ? 'var(--color-success)' : 'var(--color-error)', fontVariationSettings: "'FILL' 1" }}>
                            {focused ? 'check_circle' : 'cancel'}
                          </span>
                        </td>
                      </tr>
                    );
                  }) : (
                    <tr>
                      <td colSpan="4" className="py-6 px-2 text-center text-on-surface-muted">
                        {loading ? 'Loading...' : 'No websites tracked today. Open the extension and start a session!'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
