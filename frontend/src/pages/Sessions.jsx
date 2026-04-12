import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import TopNavBar from '../components/TopNavBar';
import Footer from '../components/Footer';
import { getJSON } from '../utils/api';
import { useCurrentUser } from '../hooks/useCurrentUser';

const PERIODS = ['today', 'week', 'month'];
const PERIOD_LABELS = { today: 'Today', week: 'This Week', month: 'This Month' };

const fmtDurationCompact = (seconds) => {
  const s = Math.max(0, Math.floor(seconds || 0));
  if (s === 0) return null;
  if (s < 60) return '< 1m';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

const fmtDurationFull = (seconds) => {
  const s = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m ${sec}s`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
};

const getSessionMeta = (s) => {
  const focused = s.focusedTime || 0;
  const distracted = s.distractedTime || 0;
  const total = s.totalTime || 0;
  const hasData = focused > 0 || distracted > 0;
  const totalForPct = total > 0 ? total : focused + distracted;
  const focusPct = hasData && totalForPct > 0 ? Math.round((focused / totalForPct) * 100) : null;

  let status = 'IDLE/NO DATA';
  if (hasData) {
    if ((focusPct || 0) > 80) status = 'FOCUSED';
    else if ((focusPct || 0) >= 50) status = 'MIXED';
    else if (distracted > focused) status = 'DISTRACTED';
    else status = 'MIXED';
  }
  return { focusPct, status, durationLabel: fmtDurationCompact(total) || '0m' };
};

export default function Sessions() {
  const navigate = useNavigate();
  const { user } = useCurrentUser();
  const [allSessions, setAllSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('week');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('latest');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedSession, setSelectedSession] = useState(null);
  const [showIncompleteBanner, setShowIncompleteBanner] = useState(true);

  const fetchSessions = useCallback(async () => {
    try {
      const data = await getJSON('/api/dashboard/sessions');
      const sorted = (data || []).slice().sort((a, b) => new Date(b.startTime) - new Date(a.startTime));
      const deduped = sorted.filter((session, idx, arr) => {
        const thisStart = new Date(session.startTime).getTime();
        const isZero = (session.totalTime || 0) === 0;
        const nearDup = arr.find((other, j) => j !== idx && other.userId === session.userId && Math.abs(new Date(other.startTime).getTime() - thisStart) <= 120000);
        return !(isZero && nearDup);
      });
      setAllSessions(deduped);
    } catch (err) {
      console.error('Sessions fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
    const id = setInterval(fetchSessions, 15000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') fetchSessions();
    };
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [fetchSessions]);

  useEffect(() => setPage(1), [period, search, statusFilter, sortBy, perPage]);

  const now = new Date();
  const periodFiltered = useMemo(() => {
    return allSessions.filter((s) => {
      const d = new Date(s.startTime);
      if (period === 'today') return d.toDateString() === now.toDateString();
      if (period === 'week') {
        const weekAgo = new Date(now);
        weekAgo.setDate(now.getDate() - 7);
        return d >= weekAgo;
      }
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
  }, [allSessions, period, now]);

  const filtered = useMemo(() => {
    return periodFiltered.filter((s) => {
      const meta = getSessionMeta(s);
      const blob = `${new Date(s.startTime).toLocaleString()} ${meta.durationLabel || ''} ${meta.status}`.toLowerCase();
      if (search && !blob.includes(search.toLowerCase())) return false;
      if (statusFilter !== 'all' && meta.status.toLowerCase() !== statusFilter) return false;
      return true;
    });
  }, [periodFiltered, search, statusFilter]);

  const sortedFiltered = useMemo(() => {
    const copy = filtered.slice();
    copy.sort((a, b) => {
      const aMeta = getSessionMeta(a);
      const bMeta = getSessionMeta(b);
      if (sortBy === 'oldest') return new Date(a.startTime) - new Date(b.startTime);
      if (sortBy === 'longest') return (b.totalTime || 0) - (a.totalTime || 0);
      if (sortBy === 'focusHigh') return (bMeta.focusPct ?? -1) - (aMeta.focusPct ?? -1);
      if (sortBy === 'focusLow') return (aMeta.focusPct ?? 101) - (bMeta.focusPct ?? 101);
      return new Date(b.startTime) - new Date(a.startTime);
    });
    return copy;
  }, [filtered, sortBy]);

  const totalPages = Math.max(1, Math.ceil(sortedFiltered.length / perPage));
  const paged = sortedFiltered.slice((page - 1) * perPage, page * perPage);
  const totalSessions = periodFiltered.length;
  const totalTime = periodFiltered.reduce((a, s) => a + (s.totalTime || 0), 0);
  const avgLength = totalSessions > 0 ? Math.round(totalTime / totalSessions) : 0;
  const streakDays = useMemo(() => {
    const dates = [...new Set(allSessions.map((s) => new Date(s.startTime).toDateString()))];
    let streak = 0;
    const check = new Date();
    for (let i = 0; i < 30; i += 1) {
      if (dates.includes(check.toDateString())) {
        streak += 1;
        check.setDate(check.getDate() - 1);
      } else break;
    }
    return streak;
  }, [allSessions]);
  const allIncomplete = periodFiltered.length > 0 && periodFiltered.every((s) => getSessionMeta(s).status === 'INCOMPLETE');

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') setPage((p) => Math.max(1, p - 1));
      if (e.key === 'ArrowRight') setPage((p) => Math.min(totalPages, p + 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [totalPages]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') setPage((p) => Math.max(1, p - 1));
      if (e.key === 'ArrowRight') setPage((p) => Math.min(totalPages, p + 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [totalPages]);

  const openDetails = async (row) => {
    setDrawerOpen(true);
    setDetailLoading(true);
    try {
      const detail = await getJSON(`/api/sessions/${row._id}`);
      setSelectedSession({ ...row, ...detail });
    } catch {
      setSelectedSession(row);
    } finally {
      setDetailLoading(false);
    }
  };

  const statusStyles = (status, isDark) => ({
    FOCUSED: { bg: isDark ? '#052e16' : '#F0FDF4', text: isDark ? '#4ade80' : '#16A34A', border: '#BBF7D0' },
    MIXED: { bg: isDark ? '#1c1408' : '#FFFBEB', text: isDark ? '#fbbf24' : '#D97706', border: '#FDE68A' },
    DISTRACTED: { bg: isDark ? '#1f0707' : '#FEF2F2', text: isDark ? '#f87171' : '#DC2626', border: '#FECACA' },
    'IDLE/NO DATA': { bg: isDark ? '#111827' : '#F9FAFB', text: isDark ? '#9ca3af' : '#6B7280', border: '#E5E7EB' },
  }[status]);

  const isDark = document.documentElement.classList.contains('dark');

  return (
    <div className="bg-theme text-on-surface min-h-screen font-body app-shell">
      <Sidebar />
      <TopNavBar />
      <main className="app-main pt-24 px-6 md:px-10 pb-12 min-h-screen">
        <div className="max-w-[1600px] mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-end mb-10 gap-6">
          <div className="space-y-2">
            <h1 className="text-4xl font-extrabold font-headline text-on-surface tracking-tight">Session History</h1>
            <p className="text-on-secondary-container font-body">All your tracked deep work sessions</p>
            <p className="text-[13px]" style={{ color: '#6B7280' }}>Showing data for {PERIOD_LABELS[period]} · {totalSessions} sessions · {fmtDurationCompact(totalTime) || '—'} total</p>
          </div>
          <div className="flex card p-1 rounded-xl gap-1">
            {PERIODS.map((p) => (
              <button key={p} onClick={() => setPeriod(p)} className="px-4 py-1.5 text-[13px] font-medium rounded-lg transition-all" style={{ backgroundColor: period === p ? 'var(--color-primary)' : 'transparent', color: period === p ? '#fff' : 'var(--color-on-surface-muted)', fontWeight: period === p ? '700' : '500' }}>
                {PERIOD_LABELS[p]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {[
            { label: 'Total Sessions', value: loading ? '—' : totalSessions, strip: '#2563EB', icon: 'history' },
            { label: 'Total Time', value: loading ? '—' : (fmtDurationCompact(totalTime) || '—'), strip: '#2563EB', icon: 'schedule' },
            { label: 'Avg Session', value: loading ? '—' : (fmtDurationCompact(avgLength) || '—'), strip: '#D97706', icon: 'bolt' },
            { label: 'Best Streak', value: loading ? '—' : `${streakDays} Day${streakDays !== 1 ? 's' : ''} 🔥`, strip: streakDays >= 7 ? '#EA580C' : streakDays >= 3 ? '#D97706' : '#9CA3AF', icon: 'local_fire_department' },
          ].map((card) => (
            <div key={card.label} className="card p-6 rounded-xl relative overflow-hidden">
              <div className="absolute left-0 right-0 top-0 h-1" style={{ backgroundColor: card.strip }} />
              <p className="text-on-secondary-container text-xs font-bold uppercase tracking-widest mb-4">{card.label}</p>
              <div className="flex items-center justify-between">
                <div className="text-2xl font-black font-headline text-on-surface">{card.value}</div>
                <span className="material-symbols-outlined text-primary opacity-60">{card.icon}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="card p-4 rounded-2xl mb-4 flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[240px]">
            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-secondary-container text-xl">search</span>
            <input className="w-full rounded-xl py-3 pl-12 pr-4 text-sm text-on-surface placeholder:text-on-secondary-container focus:outline-none transition-all" style={{ backgroundColor: 'var(--color-bg)', border: '1px solid var(--color-border-faint)' }} placeholder="Search by date or duration..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="rounded-xl py-3 px-4 text-sm min-w-[150px]" style={{ backgroundColor: 'var(--color-bg)', border: '1px solid var(--color-border-faint)' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All Status</option>
            <option value="focused">Focused only</option>
            <option value="mixed">Mixed only</option>
            <option value="distracted">Distracted only</option>
            <option value="incomplete">Incomplete only</option>
          </select>
          <select className="rounded-xl py-3 px-4 text-sm min-w-[170px]" style={{ backgroundColor: 'var(--color-bg)', border: '1px solid var(--color-border-faint)' }} value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="latest">Latest First</option>
            <option value="oldest">Oldest First</option>
            <option value="longest">Longest Duration</option>
            <option value="focusHigh">Highest Focus %</option>
            <option value="focusLow">Lowest Focus %</option>
          </select>
          <button onClick={fetchSessions} className="px-4 py-3 rounded-xl text-sm font-semibold text-primary hover:underline">↺ Refresh</button>
        </div>

        {allIncomplete && showIncompleteBanner && (
          <div className="mb-4 rounded-xl border px-4 py-3 flex items-start justify-between gap-3" style={{ backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }}>
            <div className="flex gap-2">
              <span className="material-symbols-outlined text-[18px]" style={{ color: '#D97706' }}>warning</span>
              <p className="text-sm" style={{ color: '#92400E' }}>These sessions have no tracked data. Make sure the extension is active while browsing.</p>
            </div>
            <button onClick={() => setShowIncompleteBanner(false)} className="text-on-surface-faint">×</button>
          </div>
        )}

        <div className="card overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr style={{ backgroundColor: 'var(--color-surface-high)' }}>
                  <th className="px-8 py-5 text-xs font-bold text-on-secondary-container uppercase tracking-widest">Date</th>
                  <th className="px-8 py-5 text-xs font-bold text-on-secondary-container uppercase tracking-widest">Duration</th>
                  <th className="px-8 py-5 text-xs font-bold text-on-secondary-container uppercase tracking-widest">Focus %</th>
                  <th className="px-8 py-5 text-xs font-bold text-on-secondary-container uppercase tracking-widest">Status</th>
                  <th className="px-8 py-5 text-xs font-bold text-on-secondary-container uppercase tracking-widest text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="5" className="px-8 py-12 text-center text-on-secondary-container">Loading sessions...</td></tr>
                ) : paged.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="px-8 py-14 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <span className="material-symbols-outlined text-[48px] text-on-surface-faint">timer</span>
                        <p className="font-semibold text-on-surface">No sessions found</p>
                        <p className="text-sm text-on-surface-muted">Try a different filter or start tracking now</p>
                        <button onClick={() => navigate('/dashboard')} className="btn-primary px-4 py-2 rounded-lg text-sm">Start Session</button>
                      </div>
                    </td>
                  </tr>
                ) : paged.map((row, i) => {
                  const meta = getSessionMeta(row);
                  const { date, time } = (() => {
                    const d = new Date(row.startTime);
                    return { date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), time: d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) };
                  })();
                  const st = statusStyles(meta.status, isDark);
                  const fill = meta.focusPct == null ? '#E5E7EB' : meta.focusPct > 80 ? '#16A34A' : meta.focusPct >= 50 ? '#D97706' : '#DC2626';
                  return (
                    <tr key={row._id || i} className="transition-colors duration-150" style={{ borderTop: '1px solid var(--color-border-faint)' }} onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = isDark ? '#1F2937' : '#F8F7F4'; }} onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}>
                      <td className="px-8 py-6"><div className="flex flex-col"><span className="text-on-surface font-semibold">{date}</span><span className="text-xs text-on-secondary-container">{time}</span></div></td>
                      <td className="px-8 py-6 text-on-surface font-medium">{meta.durationLabel || <span className="text-on-surface-faint">—</span>}</td>
                      <td className="px-8 py-6">
                        {meta.focusPct == null ? <span className="text-on-surface-faint">—</span> : (
                          <div className="flex items-center gap-3">
                            <div className="w-28 h-[6px] rounded-[3px] overflow-hidden" style={{ backgroundColor: isDark ? '#374151' : '#E5E7EB' }}>
                              <div className="h-full rounded-[3px]" style={{ width: `${meta.focusPct}%`, backgroundColor: fill }} />
                            </div>
                            <span className="text-sm font-bold" style={{ color: fill }}>{meta.focusPct}%</span>
                          </div>
                        )}
                      </td>
                      <td className="px-8 py-6"><span className="px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase border" style={{ backgroundColor: st.bg, color: st.text, borderColor: st.border }}>{meta.status}</span></td>
                      <td className="px-8 py-6 text-right"><button className="text-primary border px-4 py-1.5 rounded-lg text-xs font-bold transition-all hover:opacity-80" style={{ borderColor: 'rgba(56,189,248,0.3)' }} onClick={() => openDetails(row)}>View</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-8 py-6 flex items-center justify-between" style={{ borderTop: '1px solid var(--color-border-faint)', backgroundColor: 'var(--color-surface-high)' }}>
            <p className="text-xs text-on-secondary-container font-medium">Showing {Math.min((page - 1) * perPage + 1, sortedFiltered.length)}–{Math.min(page * perPage, sortedFiltered.length)} of {sortedFiltered.length} results</p>
            <div className="flex items-center gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="p-2 rounded-lg text-on-secondary-container hover:text-on-surface disabled:opacity-30"><span className="material-symbols-outlined text-sm">chevron_left</span></button>
              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((p) => (
                  <button key={p} onClick={() => setPage(p)} className="w-8 h-8 rounded-lg text-xs font-bold" style={{ backgroundColor: p === page ? '#2563EB' : 'transparent', color: p === page ? '#fff' : 'var(--color-on-surface-muted)' }}>{p}</button>
                ))}
              </div>
              <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="p-2 rounded-lg text-on-secondary-container hover:text-on-surface disabled:opacity-30"><span className="material-symbols-outlined text-sm">chevron_right</span></button>
              <select value={perPage} onChange={(e) => setPerPage(Number(e.target.value))} className="ml-2 rounded-lg px-2 py-1 text-xs" style={{ backgroundColor: 'var(--color-bg)', border: '1px solid var(--color-border-faint)' }}>
                <option value={10}>10 per page</option>
                <option value={25}>25 per page</option>
                <option value={50}>50 per page</option>
              </select>
            </div>
          </div>
        </div>
        </div>
      </main>

      {drawerOpen && (
        <div className="fixed inset-0 z-50">
          <button className="absolute inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute right-0 top-0 h-full w-[400px] bg-surface border-l border-theme-faint p-5 shadow-2xl transition-transform duration-250 ease-out">
            <div className="flex items-center justify-between mb-4"><h3 className="font-bold text-lg">Session Detail</h3><button onClick={() => setDrawerOpen(false)} className="text-on-surface-faint">×</button></div>
            {detailLoading ? (
              <p className="text-on-surface-muted text-sm">Loading session details...</p>
            ) : selectedSession ? (
              <>
                <p className="text-sm text-on-surface-muted mb-4">{new Date(selectedSession.startTime).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} · {new Date(selectedSession.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                <div className="grid grid-cols-2 gap-2 mb-5">
                  <div className="card p-3"><p className="text-xs text-on-surface-muted">Duration</p><p className="font-bold">{fmtDurationFull(selectedSession.totalTime || 0)}</p></div>
                  <div className="card p-3"><p className="text-xs text-on-surface-muted">Focus %</p><p className="font-bold">{getSessionMeta(selectedSession).focusPct ?? 0}%</p></div>
                </div>
                <h4 className="text-xs font-bold tracking-widest text-on-surface-muted mb-2">WEBSITES VISITED</h4>
                <div className="mb-5 text-sm text-on-surface-muted">No per-site breakdown available for this session yet.</div>
                <h4 className="text-xs font-bold tracking-widest text-on-surface-muted mb-2">TIMELINE</h4>
                <div className="space-y-1 text-sm">
                  <p>{new Date(selectedSession.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} Started</p>
                  <p>{new Date(new Date(selectedSession.startTime).getTime() + Math.max(selectedSession.totalTime || 0, 60) * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} Session ended</p>
                </div>
                <button className="mt-6 text-red-500 border border-red-300 px-3 py-2 rounded-lg text-sm" onClick={() => {
                  if (!selectedSession?._id) return;
                  setAllSessions((prev) => prev.filter((s) => s._id !== selectedSession._id));
                  setDrawerOpen(false);
                }}>Delete Session</button>
              </>
            ) : null}
          </aside>
        </div>
      )}
      <Footer />
    </div>
  );
}
