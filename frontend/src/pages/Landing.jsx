import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import activitytrackingImg from '../assets/activitytracking.png';
import focusanalyticsImg from '../assets/focusanalytics.png';
import AIinsightImg from '../assets/AIinsight.png';
import screenfreezeImg from '../assets/screenfreeze.png';
import installExtImg from '../assets/installextension.png';
import trackAutoImg from '../assets/trackautomamticaly.png';
import getInsightsImg from '../assets/getAIinsight.png';

const EXTENSION_DOWNLOAD_URL = '/FocusBuddyExtension.zip';

const useInView = () => {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setShown(true);
      },
      { threshold: 0.15 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return { ref, shown };
};

const Reveal = ({ children, delay = 0, className = '' }) => {
  const { ref, shown } = useInView();
  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: shown ? 1 : 0,
        transform: shown ? 'translateY(0)' : 'translateY(20px)',
        transition: `opacity 600ms ease-out ${delay}ms, transform 600ms ease-out ${delay}ms`
      }}
    >
      {children}
    </div>
  );
};

const CountStat = ({ value, suffix = '', label }) => {
  const { ref, shown } = useInView();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!shown) return;
    let raf;
    const start = performance.now();
    const duration = 1000;
    const step = (now) => {
      const p = Math.min((now - start) / duration, 1);
      setN(Math.round(value * p));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [shown, value]);
  return (
    <div ref={ref} className="text-center px-6 py-2">
      <div className="text-4xl sm:text-5xl font-extrabold" style={{ color: 'var(--accent)', letterSpacing: '-1px' }}>
        {n}{suffix}
      </div>
      <div className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>{label}</div>
    </div>
  );
};

export default function Landing() {
  const { isDark, toggle } = useTheme();
  const [open, setOpen] = useState(false);
  const nav = useMemo(
    () => [
      { label: 'Features', id: 'features' },
      { label: 'Pricing', id: 'pricing' },
      { label: 'How It Works', id: 'how-it-works' },
      { label: 'About', id: 'about' }
    ],
    []
  );

  const goTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div className="landing-theme min-h-screen" style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)', fontFamily: 'Inter, sans-serif' }}>
      <style>{`
        .landing-theme {
          --bg-primary: #FAFAF9;
          --bg-secondary: #F5F5F4;
          --bg-card: #FFFFFF;
          --text-primary: #1C1917;
          --text-secondary: #78716C;
          --text-muted: #A8A29E;
          --border: #E7E5E4;
          --accent: #2563EB;
          --accent-light: #EFF6FF;
          --focused: #16A34A;
          --distracted: #DC2626;
          --purple: #7C3AED;
        }
        .dark .landing-theme {
          --bg-primary: #0C0A09;
          --bg-secondary: #1C1917;
          --bg-card: #292524;
          --text-primary: #FAFAF9;
          --text-secondary: #A8A29E;
          --text-muted: #57534E;
          --border: #292524;
          --accent: #3B82F6;
          --accent-light: #1E3A5F;
        }
        .pulse-border { animation: pulse-border 2.5s infinite; }
        @keyframes pulse-border {
          0%,100% { box-shadow: 0 0 0 0 rgba(37,99,235,0.3); }
          50% { box-shadow: 0 0 0 6px rgba(37,99,235,0); }
        }
        @keyframes float {
          0%,100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
      `}</style>

      <header className="sticky top-0 z-50 border-b" style={{ borderColor: 'var(--border)', background: isDark ? 'rgba(12,10,9,0.8)' : 'rgba(255,255,255,0.8)', backdropFilter: 'blur(12px)' }}>
        <div className="h-16 max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold" style={{ background: 'var(--accent)' }}>F</div>
            <div className="font-semibold text-[17px]">FocusBuddy</div>
            <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: '#22C55E' }} />
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm">
            {nav.map((n) => (
              <button key={n.id} onClick={() => goTo(n.id)} className="transition-all hover:underline underline-offset-4" style={{ color: 'var(--text-secondary)' }}>
                {n.label}
              </button>
            ))}
          </nav>
          <div className="hidden sm:flex items-center gap-2">
            <button onClick={toggle} className="w-9 h-9 rounded-lg border" style={{ borderColor: 'var(--border)' }}>{isDark ? '☀' : '☾'}</button>
            <Link to="/login" className="px-4 py-2 rounded-lg text-sm" style={{ color: 'var(--text-secondary)' }}>Login</Link>
            <Link to="/signup" className="px-4 py-2 rounded-lg text-sm font-semibold text-white" style={{ background: 'var(--accent)' }}>Sign Up Free</Link>
          </div>
          <button className="md:hidden" onClick={() => setOpen((p) => !p)}>☰</button>
        </div>
        {open && (
          <div className="md:hidden border-t px-4 py-3 space-y-2" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
            {nav.map((n) => <button key={n.id} className="block w-full text-left" onClick={() => { goTo(n.id); setOpen(false); }}>{n.label}</button>)}
            <div className="flex gap-2 pt-2">
              <Link to="/login" className="flex-1 text-center py-2 rounded-lg border" style={{ borderColor: 'var(--border)' }}>Login</Link>
              <Link to="/signup" className="flex-1 text-center py-2 rounded-lg text-white" style={{ background: 'var(--accent)' }}>Sign Up</Link>
            </div>
          </div>
        )}
      </header>

      <main>
        <section className="pt-24 sm:pt-32 pb-20 px-4 text-center relative overflow-hidden">
          <div className="absolute inset-0 pointer-events-none" style={{ background: isDark ? 'radial-gradient(circle 800px at 50% 0%, #1E3A5F 0%, transparent 70%)' : 'radial-gradient(circle 800px at 50% 0%, #DBEAFE 0%, transparent 70%)', opacity: 0.6 }} />
          <div className="relative max-w-5xl mx-auto">
            <Link to="/insights" className="inline-flex items-center gap-2 text-xs font-medium rounded-full px-4 py-1.5 pulse-border" style={{ border: '1px solid color-mix(in srgb, var(--accent) 30%, transparent)', color: 'var(--accent)', background: 'color-mix(in srgb, var(--accent) 8%, transparent)' }}>
              ✦ NEW — AI Focus Insights v2.0 is here →
            </Link>
            <Reveal delay={80}>
              <h1 className="mt-6 text-[40px] sm:text-[56px] lg:text-[72px] leading-none font-extrabold" style={{ letterSpacing: '-2px', fontFamily: '"Cal Sans", Inter, sans-serif' }}>
                <span>Track Your Focus.</span><br />
                <span style={{ background: 'linear-gradient(90deg,#2563EB,#7C3AED)', WebkitBackgroundClip: 'text', color: 'transparent' }}>Beat Distractions.</span>
              </h1>
            </Reveal>
            <Reveal delay={140}>
              <p className="mt-6 max-w-2xl mx-auto text-base sm:text-lg leading-7" style={{ color: 'var(--text-secondary)' }}>
                Reclaim your deep work hours with intelligent, extension-based activity tracking. Know exactly where your time goes — and take it back.
              </p>
            </Reveal>
            <Reveal delay={220}>
              <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3">
                <Link to="/signup" className="h-12 px-6 rounded-xl inline-flex items-center justify-center text-white text-[15px] font-semibold" style={{ background: '#2563EB', boxShadow: '0 4px 14px rgba(37,99,235,0.3)' }}>Get Started Free →</Link>
                <a href={EXTENSION_DOWNLOAD_URL} download className="h-12 px-6 rounded-xl inline-flex items-center justify-center gap-2 text-[15px] border transition-all hover:bg-zinc-50" style={{ borderColor: 'var(--border)' }}>
                  <span>📦</span> Download Extension
                </a>
              </div>
              <p className="mt-4 text-[11px] text-zinc-400">
                Not on Store? Download & Load via <span className="text-blue-500 underline cursor-help" title="Go to chrome://extensions, enable Developer Mode, and 'Load unpacked' the extracted folder.">Developer Mode</span>
              </p>
            </Reveal>
            <div className="mt-6">
              <div style={{ color: '#F59E0B' }}>★★★★★</div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Trusted by 100+ students & remote workers</div>
            </div>

            <Reveal delay={280} className="mt-16 relative max-w-5xl mx-auto">
              <div className="relative rounded-2xl overflow-hidden border" style={{ background: '#1C1917', borderColor: '#292524', boxShadow: '0 25px 50px rgba(0,0,0,0.15),0 0 0 1px rgba(255,255,255,0.05)' }}>
                <div className="h-9 px-4 flex items-center justify-between" style={{ background: '#292524' }}>
                  <div className="flex gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: '#EF4444' }} />
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: '#F59E0B' }} />
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: '#22C55E' }} />
                  </div>
                  <div className="text-xs px-3 py-1 rounded-full" style={{ background: '#1C1917', color: '#A8A29E' }}>app.focusbuddy.io/dashboard</div>
                  <div />
                </div>
                <div className="flex">
                  <aside className="hidden md:block w-[180px] p-4 text-xs space-y-3" style={{ background: '#0C0A09', color: '#A8A29E' }}>
                    <div className="font-semibold text-white">FocusBuddy</div>
                    <div className="text-blue-400">Dashboard</div>
                    <div>Sessions</div><div>AI Insights</div><div>Reports</div><div>Settings</div>
                  </aside>
                  <div className="flex-1 p-4 text-white">
                    <div className="grid sm:grid-cols-3 gap-3">
                      <div className="rounded-xl p-3 border" style={{ borderColor: '#292524' }}><div className="text-xs text-zinc-400">FOCUSED</div><div className="text-2xl font-bold text-green-500 tabular-nums">06h 15m</div></div>
                      <div className="rounded-xl p-3 border" style={{ borderColor: '#292524' }}><div className="text-xs text-zinc-400">DISTRACTED</div><div className="text-2xl font-bold text-red-500 tabular-nums">01h 42m</div></div>
                      <div className="rounded-xl p-3 border" style={{ borderColor: '#292524' }}><div className="text-xs text-zinc-400">FOCUS SCORE</div><div className="text-2xl font-bold text-blue-400 tabular-nums">87%</div></div>
                    </div>
                    <div className="grid lg:grid-cols-2 gap-3 mt-3">
                      <div className="rounded-xl p-3 border" style={{ borderColor: '#292524' }}>
                        <div className="text-xs text-zinc-400 mb-2">Weekly Focus</div>
                        <svg viewBox="0 0 220 80" className="w-full h-28">
                          {[16, 28, 38, 52, 66].map((h, i) => <rect key={i} x={i * 40 + 10} y={74 - h} width="24" height={h} fill={i === 4 ? '#2563EB' : '#3F3F46'} rx="4" />)}
                        </svg>
                      </div>
                      <div className="rounded-xl p-3 border text-sm" style={{ borderColor: '#292524' }}>
                        <div className="flex justify-between"><span>figma.com</span><span className="text-green-400">3h 45m</span></div>
                        <div className="flex justify-between mt-2"><span>github.com</span><span className="text-green-400">2h 10m</span></div>
                        <div className="flex justify-between mt-2"><span>youtube.com</span><span className="text-red-400">42m</span></div>
                      </div>
                    </div>
                    <div className="rounded-xl p-3 border mt-3 text-sm" style={{ borderColor: '#292524' }}>🧠 AI: Your best focus window is 8AM–11AM. Schedule deep work then.</div>
                  </div>
                </div>
              </div>
              <div className="hidden lg:block absolute -top-5 -left-10 rounded-xl px-4 py-3 border text-left" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
                <div className="text-xs">🟢 Focus Streak</div><div className="font-semibold">5 Days 🔥</div>
              </div>
              <div className="hidden lg:block absolute -top-5 -right-10 rounded-xl px-4 py-3 border text-right" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
                <div className="text-xs">FOCUS SCORE</div><div className="font-semibold">87% ↑12%</div>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="py-12 border-y" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-center gap-3 text-sm">
            <span style={{ color: 'var(--text-muted)' }}>Used by teams at</span>
            <span style={{ color: 'var(--text-secondary)' }}>Google · Microsoft · Figma · Notion · GitHub · Linear</span>
          </div>
        </section>

        <section id="features" className="py-24 px-4 sm:px-6">
          <div className="max-w-5xl mx-auto text-center">
            <div className="text-[11px] font-bold tracking-[3px]" style={{ color: 'var(--accent)' }}>FEATURES</div>
            <h2 className="mt-3 text-4xl sm:text-5xl font-extrabold" style={{ fontFamily: '"Cal Sans", Inter, sans-serif' }}>Master Your Workflow</h2>
            <p className="mt-4 max-w-xl mx-auto" style={{ color: 'var(--text-secondary)' }}>Everything you need to eliminate noise and protect deep work hours.</p>
          </div>
          <div className="max-w-4xl mx-auto mt-16 grid md:grid-cols-2 gap-6">
            {[
              { title: 'Activity Tracking', body: 'Passive logging of every second spent on work vs. distraction. Zero manual entry required.', tag: 'CHROME EXTENSION', color: '#2563EB', img: activitytrackingImg },
              { title: 'Focus Analytics', body: 'See trends, streaks, and breakdowns with clean weekly insight.', tag: 'REAL-TIME DATA', color: '#16A34A', img: focusanalyticsImg },
              { title: 'AI Insights', body: 'Actionable recommendations generated from your behavior patterns.', tag: 'GROQ POWERED', color: '#7C3AED', img: AIinsightImg, isNew: true },
              { title: 'Screen Freeze', body: 'Force reset mode when distractions run too long.', tag: 'PREMIUM', color: '#EA580C', img: screenfreezeImg }
            ].map(({ title, body, tag, color, img, isNew }, i) => (
              <Reveal key={title} delay={i * 100}>
                <div className="group rounded-2xl border overflow-hidden transition-all hover:-translate-y-1 hover:shadow-xl" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                  <div className="relative h-48 overflow-hidden bg-white flex items-center justify-center p-6 border-b" style={{ borderColor: 'var(--border)' }}>
                    <img src={img} alt={title} className="max-h-full w-auto object-contain transition-transform duration-500 group-hover:scale-105" />
                    {isNew && <span className="absolute top-4 right-4 text-[10px] px-2 py-0.5 rounded bg-violet-600 text-white font-bold tracking-wider">NEW</span>}
                  </div>
                  <div className="p-7">
                    <h3 className="text-lg font-semibold">{title}</h3>
                    <p className="mt-2 text-sm leading-6" style={{ color: 'var(--text-secondary)' }}>{body}</p>
                    <div className="mt-5 flex items-center justify-between">
                      <span className="inline-block text-[10px] font-bold tracking-widest px-3 py-1 rounded-full uppercase" style={{ color, background: `color-mix(in srgb, ${color} 10%, transparent)` }}>{tag}</span>
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="py-24 px-4 sm:px-6" style={{ background: 'var(--bg-secondary)' }}>
          <div className="max-w-6xl mx-auto text-center">
            <div className="text-[11px] font-bold tracking-[3px]" style={{ color: 'var(--accent)' }}>HOW IT WORKS</div>
            <h2 className="mt-3 text-4xl font-extrabold" style={{ fontFamily: '"Cal Sans", Inter, sans-serif' }}>Up and Running in 3 Minutes</h2>
            <div className="hidden lg:block mt-10 border-t-2 border-dashed" style={{ borderColor: 'var(--border)' }} />
            <div className="mt-8 grid lg:grid-cols-3 gap-8">
              {[
                ['01', 'Install Extension', 'One click from the Chrome Web Store. Works on Chrome, Brave, and Edge.', installExtImg],
                ['02', 'Track Automatically', 'Browse normally. FocusBuddy categorizes focused and distracted activity.', trackAutoImg],
                ['03', 'Get AI Insights', 'Open dashboard for patterns, suggestions, and weekly reports.', getInsightsImg]
              ].map(([n, t, b, img]) => (
                <Reveal key={t}>
                  <div className="text-center max-w-sm mx-auto group">
                    <div className="w-13 h-13 mx-auto rounded-full border-2 flex items-center justify-center text-xl font-bold transition-all duration-300 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600" style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}>{n}</div>
                    <div className="mt-6 relative h-40 flex items-center justify-center bg-white/50 rounded-2xl p-4 border border-transparent transition-all group-hover:border-blue-100 group-hover:shadow-sm">
                      <img src={img} alt={t} className="max-h-full w-auto object-contain transition-transform duration-500 group-hover:scale-105" />
                    </div>
                    <h3 className="mt-6 text-xl font-bold">{t}</h3>
                    <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{b}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="about" className="py-24 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto grid lg:grid-cols-5 gap-8 items-center">
            <Reveal className="lg:col-span-3">
              <div className="text-[11px] font-bold tracking-[3px]" style={{ color: 'var(--accent)' }}>CHROME EXTENSION</div>
              <h2 className="mt-3 text-4xl sm:text-5xl font-extrabold leading-tight" style={{ fontFamily: '"Cal Sans", Inter, sans-serif' }}>Your Focus Companion, Always One Click Away</h2>
              <p className="mt-4 text-base leading-7" style={{ color: 'var(--text-secondary)' }}>The FocusBuddy extension quietly runs in the background, tracking every tab and sending real-time data to your dashboard.</p>
              <div className="mt-6 space-y-2 text-sm">
                {['Real-time tab tracking', 'Automatic focus classification', 'Session timer with controls', 'Instant distraction alerts', 'One-click to dashboard'].map((i) => (
                  <div key={i} className="flex items-center gap-2"><span className="w-5 h-5 rounded-full text-white text-xs flex items-center justify-center" style={{ background: 'var(--focused)' }}>✓</span>{i}</div>
                ))}
              </div>
              <a href={EXTENSION_DOWNLOAD_URL} download className="mt-8 px-5 py-3 rounded-xl border text-white inline-flex items-center gap-2 transition-transform hover:scale-105" style={{ background: '#1C1917', borderColor: '#292524' }}>
                <span>📦</span> Download Extension ZIP
              </a>
            </Reveal>
            <Reveal className="lg:col-span-2">
              <div className="mx-auto w-[320px] rounded-2xl border p-5 text-white" style={{ background: '#1C1917', borderColor: '#292524', animation: 'float 4s ease-in-out infinite' }}>
                <div className="flex justify-between"><div className="font-semibold">FocusBuddy</div><div className="text-green-400 text-sm">● Active</div></div>
                <div className="mt-4 text-center text-5xl font-extrabold tabular-nums">00:08:32</div>
                <div className="mt-3 flex justify-center gap-2"><button className="px-4 py-1 rounded bg-amber-500">Pause</button><button className="px-4 py-1 rounded bg-red-500">Stop</button></div>
                <div className="mt-4 rounded-xl p-3 border text-center" style={{ borderColor: '#292524' }}>
                  <div className="text-xs text-zinc-400">CURRENT SITE</div>
                  <div className="font-semibold mt-1">claude.ai</div>
                  <div className="inline-block mt-1 px-2 py-0.5 text-xs rounded-full bg-green-500/20 text-green-400">FOCUSED</div>
                </div>
                <div className="mt-3 text-sm text-zinc-300">Focused: 8m | Distracted: 0m</div>
                <div className="h-1 mt-2 rounded-full bg-zinc-700"><div className="h-full w-full rounded-full bg-blue-500" /></div>
                <div className="mt-3 text-blue-400 text-sm">Open Dashboard</div>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="py-16 border-y" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)' }}>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 grid sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x" style={{ borderColor: 'var(--border)' }}>
            <CountStat value={100} suffix="+" label="Active Users" />
            <CountStat value={48} suffix="h" label="Avg Focus Recovered/Month" />
            <CountStat value={87} suffix="%" label="Report Better Productivity" />
            <CountStat value={4.9} suffix=" ★" label="Average Rating" />
          </div>
        </section>

        <section id="pricing" className="py-24 px-4 sm:px-6">
          <div className="max-w-5xl mx-auto text-center">
            <div className="text-[11px] font-bold tracking-[3px]" style={{ color: 'var(--accent)' }}>PRICING</div>
            <h2 className="mt-3 text-4xl font-extrabold" style={{ fontFamily: '"Cal Sans", Inter, sans-serif' }}>Simple, Transparent Pricing</h2>
            <p className="mt-3" style={{ color: 'var(--text-secondary)' }}>Start free. Upgrade when you're ready.</p>
          </div>
          <div className="max-w-3xl mx-auto mt-12 grid md:grid-cols-2 gap-6">
            <Reveal>
              <div className="rounded-[20px] border p-8 text-left relative" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                <span className="text-xs px-3 py-1 rounded-full" style={{ background: 'rgba(22,163,74,0.1)', color: '#16A34A' }}>Free Forever</span>
                <div className="mt-5 text-5xl font-extrabold">₹0 <span className="text-base font-medium" style={{ color: 'var(--text-secondary)' }}>/month</span></div>
                <ul className="mt-6 space-y-2 text-sm">
                  <li>✓ Basic activity tracking</li><li>✓ Today's dashboard</li><li>✓ 7-day history</li>
                  <li style={{ color: 'var(--text-muted)' }}>✗ AI insights</li><li style={{ color: 'var(--text-muted)' }}>✗ Weekly reports</li><li style={{ color: 'var(--text-muted)' }}>✗ Screen freeze</li>
                </ul>
                <Link to="/signup" className="mt-6 inline-flex w-full justify-center py-3 rounded-xl border" style={{ borderColor: 'var(--border)' }}>Get Started Free</Link>
              </div>
            </Reveal>
            <Reveal delay={120}>
              <div className="rounded-[20px] border-2 p-8 text-left relative" style={{ background: 'var(--bg-card)', borderColor: '#2563EB' }}>
                <span className="absolute top-4 right-4 text-[10px] px-2 py-1 rounded bg-blue-600 text-white">RECOMMENDED</span>
                <div className="mt-2 text-5xl font-extrabold" style={{ color: 'var(--accent)' }}>₹299 <span className="text-base font-medium" style={{ color: 'var(--text-secondary)' }}>/month</span></div>
                <ul className="mt-6 space-y-2 text-sm">
                  <li>✓ Everything in Free</li><li>✓ AI-powered insights (Groq)</li><li>✓ Weekly email reports</li><li>✓ Screen freeze control</li><li>✓ Browser notifications</li><li>✓ Advanced analytics</li><li>✓ Priority support</li>
                </ul>
                <Link to="/signup" className="mt-6 inline-flex w-full justify-center py-3 rounded-xl text-white" style={{ background: '#2563EB' }}>Upgrade to Premium</Link>
                <p className="text-center text-xs mt-3" style={{ color: 'var(--text-muted)' }}>30-day money back guarantee</p>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="py-24 px-4 sm:px-6">
          <div className="max-w-5xl mx-auto rounded-3xl border p-10 sm:p-14 text-center relative overflow-hidden" style={{ background: 'linear-gradient(135deg,#1E3A5F 0%,#2E1065 100%)', borderColor: 'rgba(37,99,235,0.3)' }}>
            <div className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(circle,#ffffff08 1px,transparent 1px)', backgroundSize: '24px 24px' }} />
            <div className="relative">
              <h2 className="text-4xl sm:text-6xl font-extrabold text-white" style={{ fontFamily: '"Cal Sans", Inter, sans-serif' }}>Ready to find your focus?</h2>
              <p className="mt-4 text-lg text-white/70">Start free. No credit card required.</p>
              <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3">
                <Link to="/signup" className="px-6 py-3 rounded-xl font-semibold" style={{ background: '#fff', color: '#1E3A5F' }}>Get Started for Free</Link>
                <button onClick={() => goTo('pricing')} className="px-6 py-3 rounded-xl border text-white" style={{ borderColor: 'rgba(255,255,255,0.3)' }}>View Pricing</button>
              </div>
              <p className="mt-6 text-sm text-white/50">✓ No credit card · ✓ Free forever plan · ✓ Cancel anytime</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="pt-16 pb-8 border-t px-4 sm:px-6" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)' }}>
        <div className="max-w-7xl mx-auto grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="lg:col-span-1">
            <div className="flex items-center gap-2 font-semibold"><span className="w-8 h-8 rounded-lg flex items-center justify-center text-white" style={{ background: 'var(--accent)' }}>F</span>FocusBuddy</div>
            <p className="mt-3 text-sm max-w-xs" style={{ color: 'var(--text-secondary)' }}>Building the digital sanctuary for deep work and high-performance individuals.</p>
            <div className="mt-4 text-sm" style={{ color: 'var(--text-muted)' }}>Twitter · GitHub · LinkedIn</div>
          </div>
          <div>
            <div className="text-[11px] tracking-[2px] font-semibold mb-3" style={{ color: 'var(--text-muted)' }}>PRODUCT</div>
            <div className="space-y-2 text-sm" style={{ color: 'var(--text-secondary)' }}> <div>Features</div><div>Pricing</div><div>Changelog</div><div>Chrome Extension</div> </div>
          </div>
          <div>
            <div className="text-[11px] tracking-[2px] font-semibold mb-3" style={{ color: 'var(--text-muted)' }}>COMPANY</div>
            <div className="space-y-2 text-sm" style={{ color: 'var(--text-secondary)' }}> <div>About</div><div>Blog</div><div>Careers</div><div>Contact</div> </div>
          </div>
          <div>
            <div className="text-[11px] tracking-[2px] font-semibold mb-3" style={{ color: 'var(--text-muted)' }}>LEGAL</div>
            <div className="space-y-2 text-sm" style={{ color: 'var(--text-secondary)' }}> <div>Privacy Policy</div><div>Terms of Service</div> </div>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-12 pt-6 border-t flex flex-col sm:flex-row justify-between text-sm" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
          <span>© 2025 FocusBuddy Inc.</span>
          <span>Made with ♥ for deep workers</span>
        </div>
      </footer>
    </div>
  );
}
