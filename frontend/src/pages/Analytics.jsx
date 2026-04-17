import React, { useState, useEffect, useCallback } from 'react';
import html2pdf from 'html2pdf.js';
import Sidebar from '../components/Sidebar';
import TopNavBar from '../components/TopNavBar';
import Footer from '../components/Footer';
import { authFetch, getJSON, fmtDuration } from '../utils/api';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { useToast } from '../components/Toast';

const PERIOD_LABELS = ['This Week', 'This Month', 'Last Month'];
const DAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function Analytics() {
  const { user } = useCurrentUser();
  const { showToast } = useToast();
  const [period, setPeriod] = useState('This Week');
  const [weekly, setWeekly] = useState({});
  const [today, setToday] = useState(null);
  const [websites, setWebsites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [aiInsights, setAiInsights] = useState(null);
  const [isPdfGenerating, setIsPdfGenerating] = useState(false);
  const [isEmailSending, setIsEmailSending] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [weeklyData, todayData, websiteData, aiData] = await Promise.all([
        getJSON('/api/dashboard/weekly'),
        getJSON('/api/dashboard/today'),
        getJSON('/api/dashboard/websites'),
        getJSON('/api/ai/insights').catch(() => null),
      ]);
      setWeekly(weeklyData);
      setToday(todayData);
      setWebsites(websiteData);
      setAiInsights(aiData);
    } catch (err) {
      console.error('Analytics fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const id = setInterval(fetchData, 20_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') fetchData();
    };
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [fetchData]);

  // Aggregate weekly stats
  const now = new Date();
  const weekEntries = Object.entries(weekly).filter(([dateStr]) => {
    const d = new Date(dateStr);
    const cutoff = new Date(now); cutoff.setDate(now.getDate() - 7);
    return d >= cutoff;
  });
  const weekTotal = weekEntries.reduce((a, [, v]) => a + (v.total || 0), 0);
  const weekFocused = weekEntries.reduce((a, [, v]) => a + (v.focused || 0), 0);
  const weekDistracted = weekEntries.reduce((a, [, v]) => a + (v.distracted || 0), 0);
  const weekFocusPct = weekTotal > 0 ? Math.round((weekFocused / weekTotal) * 100) : 0;
  const weekDistractedPct = weekTotal > 0 ? Math.round((weekDistracted / weekTotal) * 100) : 0;
  const avgDailyFocus = weekEntries.length > 0 ? Math.round(weekFocused / weekEntries.length) : 0;

  // Daily bar chart data (last 7 days Mon→Sun order)
  const today_num = now.getDay(); // 0=Sun
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() - 6 + i);
    const key = d.toISOString().split('T')[0];
    const data = weekly[key] || { focused: 0, distracted: 0, total: 0 };
    const dayIdx = d.getDay(); // 0=Sun
    const dayLabel = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][dayIdx];
    return { label: dayLabel, key, focused: data.focused || 0, distracted: data.distracted || 0, total: data.total || 0 };
  });
  const maxTotal = Math.max(...last7.map(d => d.total), 1);

  // Top websites
  const topSites = websites.slice(0, 5);
  const maxSiteTime = topSites.length > 0 ? topSites[0].timeSpent : 1;

  const handlePrint = async () => {
    if (isPdfGenerating) return;
    setIsPdfGenerating(true);
    showToast('Preparing your PDF report...', 'info');
    try {
      const element = document.getElementById('analytics-content');
      if (element) {
        const opt = {
          margin: 0.5,
          filename: `FocusBuddy_Report_${period.replace(' ', '_')}.pdf`,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true },
          jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
        };
        await html2pdf().from(element).set(opt).save();
        showToast('PDF downloaded successfully!', 'success');
      }
    } catch (err) {
      console.error(err);
      showToast('Failed to generate PDF', 'error');
    } finally {
      setIsPdfGenerating(false);
    }
  };

  const handleEmailReport = async () => {
    if (isEmailSending) return;
    setIsEmailSending(true);
    showToast('Sending report email...', 'info');
    try {
      const summary = {
        totalTime: fmtDuration(weekTotal),
        focusedTime: fmtDuration(weekFocused),
        distractedTime: fmtDuration(weekDistracted),
        focusScore: `${weekFocusPct}%`
      };
      const insightsArray = aiInsights?.aiInsights?.insights || [];
      const siteUsageData = websites.slice(0, 15).map(s => ({
        domain: s.domain,
        timeSpent: fmtDuration(s.timeSpent),
        classification: s.classification === 'focused' ? 'Productive' : 'Distracted'
      }));
      const res = await authFetch('/api/mail/report', {
        method: 'POST',
        body: JSON.stringify({ 
          period, 
          summary, 
          aiInsights: insightsArray,
          siteUsage: siteUsageData 
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Failed to send report');
      showToast('Report email sent successfully!', 'success');
    } catch (error) {
      showToast('Failed to send report email', 'error');
    } finally {
      setIsEmailSending(false);
    }
  };

  return (
    <div className="bg-theme text-on-surface font-body min-h-screen app-shell">
      <Sidebar />

      {/* TopNavBar */}
      <TopNavBar />

      <main className="app-main pt-24 px-6 md:px-10 pb-12 min-h-screen">
        <div id="analytics-content" className="max-w-[1600px] mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-10 gap-6">
          <div>
            <h1 className="text-4xl font-extrabold font-headline tracking-tight text-on-surface mb-2">Reports & Analytics</h1>
            <p className="text-on-secondary-container font-body">Your productivity data and insights</p>
          </div>
          <div className="flex gap-3">
            <button
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg border text-on-surface font-medium hover:brightness-110 transition-colors disabled:opacity-60"
              style={{ borderColor: 'var(--color-border-faint)' }}
              onClick={handleEmailReport}
              disabled={isEmailSending}
            >
              <span className="material-symbols-outlined text-sm">mail</span>
              {isEmailSending ? 'Sending...' : 'Email Report'}
            </button>
            <button
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-[#004965] font-bold shadow-lg hover:opacity-90 transition-opacity disabled:opacity-60"
              style={{ backgroundColor: 'var(--color-primary)' }}
              onClick={handlePrint}
              disabled={isPdfGenerating}
            >
              <span className="material-symbols-outlined text-sm">download</span>
              {isPdfGenerating ? 'Preparing PDF...' : 'Download PDF'}
            </button>
          </div>
        </div>

        {/* Period Selector */}
        <div className="flex card p-1.5 rounded-xl w-fit mb-8 shadow-inner gap-1">
          {PERIOD_LABELS.map(p => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className="px-6 py-2 rounded-lg text-sm font-semibold transition-all"
              style={{
                backgroundColor: period === p ? 'var(--color-surface-high)' : 'transparent',
                color: period === p ? 'var(--color-primary)' : 'var(--color-on-surface-muted)',
              }}
            >
              {p}
            </button>
          ))}
        </div>

        {/* Summary Card */}
        <section className="card border-l-4 rounded-xl p-8 mb-8 shadow-xl" style={{ borderLeftColor: 'var(--color-primary)' }}>
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-xl font-bold font-headline text-on-surface">
              Weekly Summary — {new Date(now.setDate(now.getDate() - now.getDay() + 1)).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} to {new Date(now.setDate(now.getDate() + 6)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </h2>
            {weekFocusPct >= 70 && (
              <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider" style={{ backgroundColor: 'rgba(44, 203, 99, 0.1)', color: 'var(--color-success)' }}>
                Great Focus! 🎯
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
            {[
              { label: 'Total Time', value: loading ? '—' : fmtDuration(weekTotal) },
              { label: 'Focused', value: loading ? '—' : `${fmtDuration(weekFocused)} (${weekFocusPct}%)`, color: 'var(--color-success)' },
              { label: 'Distracted', value: loading ? '—' : `${fmtDuration(weekDistracted)} (${weekDistractedPct}%)`, color: 'var(--color-error)' },
              { label: 'Avg Daily Focus', value: loading ? '—' : fmtDuration(avgDailyFocus) },
            ].map(({ label, value, color }) => (
              <div key={label} className="space-y-1">
                <div className="text-on-secondary-container text-xs font-medium uppercase tracking-widest" style={color ? { color } : {}}>{label}</div>
                <div className="text-2xl font-black font-headline text-on-surface">{value}</div>
              </div>
            ))}
          </div>
          {/* Focus bar */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs font-bold text-on-secondary-container px-1">
              <span>PRODUCTIVE FLOW</span>
              <span>DISTRACTIONS</span>
            </div>
            <div className="h-4 w-full rounded-full flex overflow-hidden" style={{ backgroundColor: 'var(--color-surface-highest)' }}>
              <div className="h-full transition-all" style={{ width: `${weekFocusPct}%`, backgroundColor: 'var(--color-success)', boxShadow: '0 0 15px rgba(82,232,124,0.3)' }}></div>
              <div className="h-full transition-all" style={{ width: `${weekDistractedPct}%`, backgroundColor: 'rgba(255,180,171,0.8)' }}></div>
            </div>
          </div>
        </section>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12">
          {/* Daily Bar Chart */}
          <div className="card rounded-xl p-6 shadow-lg">
            <h3 className="text-lg font-bold font-headline text-on-surface mb-8">Daily Breakdown</h3>
            <div className="h-64 flex items-end justify-between gap-3 px-2">
              {last7.map(({ label, focused, distracted, total }) => {
                const totalH = Math.round((total / maxTotal) * 220);
                const focusedH = total > 0 ? Math.round((focused / total) * totalH) : 0;
                const distractedH = totalH - focusedH;
                return (
                  <div key={label} className="flex-1 flex flex-col items-center gap-2" title={`${label}: ${fmtDuration(focused)} focused, ${fmtDuration(distracted)} distracted`}>
                    <div className="w-full flex flex-col justify-end rounded-t-md overflow-hidden" style={{ height: `${Math.max(totalH, 4)}px`, backgroundColor: 'var(--color-surface-high)' }}>
                      <div style={{ height: `${distractedH}px`, backgroundColor: 'rgba(255,180,171,0.6)' }}></div>
                      <div style={{ height: `${focusedH}px`, backgroundColor: 'var(--color-success)' }}></div>
                    </div>
                    <span className="text-xs font-bold text-on-secondary-container">{label}</span>
                  </div>
                );
              })}
            </div>
            <div className="flex gap-6 mt-6 justify-center">
              <div className="flex items-center gap-2 text-xs font-medium text-on-secondary-container">
                <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: 'var(--color-success)' }}></div> Focused
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-on-secondary-container">
                <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: 'rgba(255,180,171,0.6)' }}></div> Distracted
              </div>
            </div>
          </div>

          {/* Top Websites */}
          <div className="card rounded-xl p-6 shadow-lg">
            <h3 className="text-lg font-bold font-headline text-on-surface mb-6">Top Websites This Week</h3>
            {loading ? (
              <p className="text-on-secondary-container text-sm">Loading...</p>
            ) : topSites.length === 0 ? (
              <p className="text-on-secondary-container text-sm">No activity tracked yet. Install the extension and browse!</p>
            ) : (
              <div className="space-y-5">
                {topSites.map((site, i) => {
                  const pct = Math.round((site.timeSpent / maxSiteTime) * 100);
                  const isFocused = site.classification === 'focused';
                  return (
                    <div key={site.domain} className="space-y-2">
                      <div className="flex justify-between items-center text-sm">
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-black text-on-secondary-container w-4">{i + 1}.</span>
                          <img src={`https://www.google.com/s2/favicons?sz=16&domain=${site.domain}`} alt="" className="w-4 h-4" />
                          <span className="font-semibold text-on-surface">{site.domain}</span>
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded uppercase"
                            style={
                              isFocused
                                ? { backgroundColor: 'rgba(82,232,124,0.12)', color: 'var(--color-success)' }
                                : { backgroundColor: 'rgba(255,180,171,0.12)', color: 'var(--color-error)' }
                            }
                          >
                            {isFocused ? 'Productive' : 'Distracted'}
                          </span>
                        </div>
                        <span className="font-mono text-on-secondary-container text-xs">{fmtDuration(site.timeSpent)}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full" style={{ backgroundColor: 'var(--color-surface-highest)' }}>
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: isFocused ? '#8ed5ff' : 'rgba(255,180,171,0.5)',
                            boxShadow: isFocused ? '0 0 10px rgba(142,213,255,0.4)' : 'none',
                          }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
