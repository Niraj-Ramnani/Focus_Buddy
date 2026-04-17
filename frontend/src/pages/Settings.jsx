import React, { useEffect, useMemo, useRef, useState } from 'react';
import Sidebar from '../components/Sidebar';
import TopNavBar from '../components/TopNavBar';
import Avatar from '../components/Avatar';
import Footer from '../components/Footer';
import { useNavigate } from 'react-router-dom';
import { authFetch } from '../utils/api';
import { useToast } from '../components/Toast';
import { useRazorpay } from '../hooks/useRazorpay';

const DEFAULT_SETTINGS = {
  notifications: {
    enabled: false,
    frequency: 'medium',
    triggerAfterMinutes: 15
  },
  screenFreeze: {
    enabled: false,
    triggerValue: 10,
    triggerUnit: 'minutes',
    duration: '30s',
    allowSkip: false,
  },
  focusSession: {
    duration: 25,
    autoAlert: true
  }
};

const LockIcon = ({ className = 'w-4 h-4 text-slate-500' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M7 10V8a5 5 0 0110 0v2m-9 0h8a2 2 0 012 2v7a2 2 0 01-2 2H8a2 2 0 01-2-2v-7a2 2 0 012-2z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const mergeSettings = (incoming = {}) => ({
  notifications: { ...DEFAULT_SETTINGS.notifications, ...(incoming.notifications || {}) },
  screenFreeze: { ...DEFAULT_SETTINGS.screenFreeze, ...(incoming.screenFreeze || {}) },
  focusSession: { ...DEFAULT_SETTINGS.focusSession, ...(incoming.focusSession || {}) }
});

const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const CLOUDINARY_UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

export default function Settings() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState(null);
  const [isDirty, setIsDirty] = useState(false);
  const [profileEditing, setProfileEditing] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileDraft, setProfileDraft] = useState({ name: '', profilePic: '' });
  const [user, setUser] = useState({ name: '', email: '', profilePic: '', plan: 'free' });
  const [planExpiresAt, setPlanExpiresAt] = useState(null);
  const [premiumModal, setPremiumModal] = useState(null);
  const initialSettingsRef = useRef(null);

  const isPremium = user.plan === 'premium';
  const formattedExpiry = planExpiresAt ? new Date(planExpiresAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' }) : null;
  const frequencyOptions = ['low', 'medium', 'high'];
  const freezeDurationOptions = ['10s', '30s', '1m'];
  const refreshPaymentStatus = async () => {
    const paymentRes = await authFetch('/api/payment/status');
    if (!paymentRes.ok) return;
    const paymentData = await paymentRes.json();
    setPlanExpiresAt(paymentData.planExpiresAt || null);
    if (paymentData.plan) {
      setUser((prev) => ({ ...prev, plan: paymentData.plan }));
    }
  };
  const { handleUpgrade, loading: paymentLoading, success: paymentSuccess } = useRazorpay({
    user,
    updateUser: setUser,
    showToast,
    onSuccess: refreshPaymentStatus
  });

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const [settingsRes, paymentRes] = await Promise.all([
          authFetch('/api/settings'),
          authFetch('/api/payment/status')
        ]);
        if (!settingsRes.ok) throw new Error('Failed to load settings');
        const data = await settingsRes.json();
        const merged = mergeSettings(data.settings);
        initialSettingsRef.current = merged;
        setSettings(merged);
        const nextUser = {
          name: data.name || '',
          email: data.email || '',
          profilePic: data.profilePic || '',
          plan: data.plan || 'free'
        };
        setUser(nextUser);
        setProfileDraft({ name: nextUser.name, profilePic: nextUser.profilePic });

        if (paymentRes.ok) {
          const paymentData = await paymentRes.json();
          setPlanExpiresAt(paymentData.planExpiresAt || null);
          if (paymentData.plan && paymentData.plan !== nextUser.plan) {
            setUser((prev) => ({ ...prev, plan: paymentData.plan }));
          }
        }
      } catch (error) {
        const fallback = mergeSettings(DEFAULT_SETTINGS);
        initialSettingsRef.current = fallback;
        setSettings(fallback);
        showToast('Failed to load settings', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  useEffect(() => {
    if (!user?.email) return;
    localStorage.setItem('focusbuddy_user', JSON.stringify(user));
  }, [user]);

  const updateSetting = (path, value) => {
    setSettings((prev) => {
      if (!prev) return prev;
      const next = structuredClone(prev);
      if (path.length === 2) next[path[0]][path[1]] = value;
      if (path.length === 3) next[path[0]][path[1]][path[2]] = value;
      return next;
    });
    setIsDirty(true);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET) {
      showToast('Cloudinary is not configured', 'error');
      return;
    }
    setProfileSaving(true);
    const data = new FormData();
    data.append('file', file);
    data.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

    try {
      const resp = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
        method: 'POST',
        body: data
      });
      const json = await resp.json();
      if (!resp.ok || !json.secure_url) {
        throw new Error(json?.error?.message || 'Upload failed');
      }
      setProfileDraft((prev) => ({ ...prev, profilePic: json.secure_url }));
      showToast('Photo uploaded', 'success');
    } catch (error) {
      showToast(`Photo upload failed: ${error.message}`, 'error');
    } finally {
      setProfileSaving(false);
    }
  };

  const saveProfile = async () => {
    setProfileSaving(true);
    try {
      const res = await authFetch('/api/user/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: profileDraft.name.trim(),
          profilePic: profileDraft.profilePic
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Update failed');
      const updatedUser = {
        ...user,
        name: data.name,
        profilePic: data.profilePic
      };
      setUser(updatedUser);
      setProfileDraft((prev) => ({ ...prev, name: data.name, profilePic: data.profilePic || '' }));
      localStorage.setItem('focusbuddy_user', JSON.stringify(updatedUser));
      setProfileEditing(false);
      showToast('Profile updated', 'success');
    } catch (error) {
      showToast('Failed to update profile', 'error');
    } finally {
      setProfileSaving(false);
    }
  };

  const Toggle = ({ enabled, onChange }) => (
    <button
      type="button"
      onClick={() => onChange(!enabled)}
      className={`w-10 h-5 rounded-full relative transition-all duration-300 ${enabled ? 'bg-sky-400' : 'bg-slate-700'}`}
    >
      <div className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-all duration-300 ${enabled ? 'left-6' : 'left-1'}`} />
    </button>
  );

  const saveSettings = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const res = await authFetch('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({ settings })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Save failed');
      const merged = mergeSettings(data.settings);
      setSettings(merged);
      initialSettingsRef.current = merged;
      setIsDirty(false);
      showToast('Settings saved! ✓', 'success');
    } catch (error) {
      showToast('Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  const applyNowToExtension = () => {
    try {
      if (window.chrome?.runtime?.sendMessage) {
        window.chrome.runtime.sendMessage({ type: 'REFRESH_SETTINGS' }, () => {
          showToast('Settings refresh requested in extension', 'info');
        });
      } else {
        window.postMessage({ type: 'FOCUS_BUDDY_ACTION', action: 'REFRESH_SETTINGS' }, '*');
        showToast('Settings refresh requested in extension', 'info');
      }
    } catch {
      window.postMessage({ type: 'FOCUS_BUDDY_ACTION', action: 'REFRESH_SETTINGS' }, '*');
      showToast('Settings refresh requested in extension', 'info');
    }
  };

  const discardChanges = () => {
    if (!initialSettingsRef.current) return;
    setSettings(structuredClone(initialSettingsRef.current));
    setIsDirty(false);
  };

  const openPremiumModal = (feature) => setPremiumModal(feature);

  const clampedFocusDuration = useMemo(() => {
    const value = Number(settings?.focusSession?.duration || 25);
    return Math.min(90, Math.max(5, value));
  }, [settings]);

  if (loading) {
    return (
      <div className="bg-theme text-on-surface min-h-screen flex app-shell relative overflow-x-hidden">
        <Sidebar />
        <TopNavBar />
        <main className="app-main pt-24 px-6 md:px-10 pb-12 min-h-screen">
          <div className="max-w-[1600px] mx-auto animate-pulse">
            <div className="h-8 w-72 rounded bg-slate-800 mb-10" />
            <div className="grid grid-cols-12 gap-8">
              <div className="col-span-12 lg:col-span-4 space-y-8">
                <div className="h-80 rounded-[2rem] bg-slate-900/70 border border-slate-800" />
                <div className="h-72 rounded-[2rem] bg-slate-900/70 border border-slate-800" />
              </div>
              <div className="col-span-12 lg:col-span-8 space-y-8">
                <div className="h-56 rounded-[2rem] bg-slate-900/70 border border-slate-800" />
                <div className="h-80 rounded-[2rem] bg-slate-900/70 border border-slate-800" />
                <div className="h-52 rounded-[2rem] bg-slate-900/70 border border-slate-800" />
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="settings-page bg-theme text-on-surface min-h-screen app-shell relative">
      <Sidebar />
      <TopNavBar />
      <main className="app-main pt-24 px-6 md:px-10 pb-12 min-h-screen">
        <style>{`
          .glass-card {
            background: var(--color-surface);
            border: 1px solid var(--color-border-faint);
            box-shadow: 0 1px 3px var(--color-card-shadow), 0 1px 2px rgba(0, 0, 0, 0.04);
          }
          .settings-page .text-slate-500,
          .settings-page .text-slate-400 {
            color: var(--color-on-surface-faint) !important;
          }
          .settings-page .text-slate-300 {
            color: var(--color-on-surface) !important;
          }
          .settings-page .bg-slate-800,
          .settings-page .bg-\\[\\#151b2d\\],
          .settings-page .bg-\\[\\#0b0c14\\],
          .settings-page .bg-\\[\\#1e293b\\] {
            background: var(--color-surface-mid) !important;
          }
          .settings-page .border-slate-700,
          .settings-page .border-\\[\\#334155\\],
          .settings-page .border-white\\/5 {
            border-color: var(--color-border-faint) !important;
          }
          .settings-page .bg-\\[\\#0f172a\\] {
            background: var(--color-surface) !important;
          }
          .cyan-glow {
            box-shadow: 0 0 15px rgba(56, 189, 248, 0.3);
          }
        `}</style>

        <div className="max-w-[1600px] mx-auto">
          <nav className="flex items-center gap-2 text-slate-500 text-xs mb-6">
            <span>Home</span>
            <span className="material-symbols-outlined text-[10px]">chevron_right</span>
            <span className="text-slate-300">Settings</span>
          </nav>

          <h1 className="text-4xl font-extrabold font-headline tracking-tight mb-10">Settings & Control Panel</h1>

          <div className="grid grid-cols-12 gap-8 items-start">
            <div className="col-span-12 lg:col-span-4 space-y-8">
              <div className="glass-card rounded-[2rem] p-8 flex flex-col items-center text-center">
                <div className="relative mb-6">
                  <Avatar src={profileDraft.profilePic || user.profilePic} name={profileDraft.name || user.name} size="xl" className="border-4 border-[#2563EB]" />
                  <input type="file" id="pic-change" className="hidden" accept="image/*" onChange={handleFileUpload} />
                  <button
                    type="button"
                    onClick={() => document.getElementById('pic-change').click()}
                    className="absolute bottom-1 right-1 w-6 h-6 bg-slate-700 rounded-full flex items-center justify-center border-2 border-[#1e293b] hover:bg-slate-600 transition-all"
                  >
                    <span className="material-symbols-outlined text-[14px]">edit</span>
                  </button>
                </div>
                <h2 className="text-xl font-bold mb-1">{user.name || 'User Name'}</h2>
                <p className="text-slate-400 text-xs mb-4">{user.email || 'user@email.com'}</p>
                <div className="bg-[#1e293b] border border-[#334155] text-[#94a3b8] text-[12px] font-bold py-1 px-4 rounded-full mb-8 flex items-center gap-1">
                  <LockIcon className="w-3.5 h-3.5 text-[#94a3b8]" />
                  {(user.plan || 'free').toUpperCase()}
                </div>
                {!profileEditing ? (
                  <button
                    type="button"
                    onClick={() => setProfileEditing(true)}
                    className="w-full bg-[#1e293b] border border-[#334155] py-3 rounded-xl text-xs font-bold hover:bg-[#2d3a4f] transition-all"
                  >
                    Edit Profile
                  </button>
                ) : (
                  <div className="w-full space-y-3 text-left">
                    <input
                      type="text"
                      value={profileDraft.name}
                      onChange={(e) => setProfileDraft((prev) => ({ ...prev, name: e.target.value }))}
                      className="w-full rounded-xl bg-[#1e293b] border border-[#334155] px-3 py-2 text-sm outline-none"
                      placeholder="Your name"
                    />
                    <button
                      type="button"
                      onClick={() => document.getElementById('pic-change').click()}
                      className="w-full rounded-xl bg-[#1e293b] border border-[#334155] px-3 py-2 text-sm font-semibold"
                    >
                      Upload Photo
                    </button>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={saveProfile}
                        disabled={profileSaving}
                        className="flex-1 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 px-3 py-2 text-sm font-bold"
                      >
                        {profileSaving ? 'Saving...' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileDraft({ name: user.name, profilePic: user.profilePic || '' });
                          setProfileEditing(false);
                        }}
                        className="flex-1 rounded-xl bg-[#1e293b] border border-[#334155] px-3 py-2 text-sm font-bold"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {isPremium ? (
                <div className="rounded-[2rem] p-8 text-emerald-50 relative overflow-hidden border border-emerald-300/30 bg-emerald-500/15">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="material-symbols-outlined text-[20px] text-emerald-300">check_circle</span>
                    <h3 className="text-lg font-black text-emerald-200">Premium Active</h3>
                  </div>
                  <p className="text-sm text-emerald-100/90 mb-6">Expires: {formattedExpiry || 'Active'}</p>
                  <button
                    type="button"
                    className="w-full bg-emerald-200 text-emerald-900 py-3 rounded-xl text-sm font-black shadow-lg"
                  >
                    Manage Subscription
                  </button>
                </div>
              ) : (
                <div className="bg-sky-400 rounded-[2rem] p-8 text-[#0b0c14] relative overflow-hidden group">
                  <div className="absolute top-4 right-4 bg-white/20 backdrop-blur-md text-[9px] font-black py-1 px-2 rounded-lg">RECOMMENDED</div>
                  <h3 className="text-lg font-black mb-1">Premium Plan</h3>
                  <div className="flex items-baseline gap-1 mb-6">
                    <span className="text-2xl font-black">₹299</span>
                    <span className="text-xs font-bold opacity-70">/ month</span>
                  </div>

                  <ul className="space-y-4 mb-8">
                    {[
                      'Advanced AI Insights',
                      'Weekly Productivity Reports',
                      'Smart Screen Freeze'
                    ].map(item => (
                      <li key={item} className="flex items-center gap-3 text-sm font-bold">
                        <span className="material-symbols-outlined text-[18px] fill-current">check_circle</span>
                        {item}
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={handleUpgrade}
                    disabled={paymentLoading || paymentSuccess}
                    className="w-full bg-white text-[#0b0c14] py-4 rounded-xl text-sm font-black shadow-lg hover:scale-[1.02] transition-all active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed"
                  >
                    {paymentSuccess ? (
                      '✓ Activated!'
                    ) : paymentLoading ? (
                      <span className="inline-flex items-center gap-2">
                        <span className="w-4 h-4 border-2 border-[#0b0c14]/30 border-t-[#0b0c14] rounded-full animate-spin" />
                        Processing...
                      </span>
                    ) : (
                      'Subscribe Now'
                    )}
                  </button>
                </div>
              )}
            </div>

            <div className="col-span-12 lg:col-span-8 space-y-8">
              <div className="glass-card rounded-[2rem] p-8">
                <div className="flex items-center justify-between mb-8">
                  <div className="flex items-center gap-3">
                    <h3 className="text-lg font-bold">AI Features</h3>
                    <span className="bg-sky-400/20 text-sky-400 text-[10px] font-black px-2 py-0.5 rounded">PRO</span>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="flex items-center justify-between group">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-slate-400 group-hover:text-sky-400 transition-colors">
                        <span className="material-symbols-outlined text-[20px]">psychology</span>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-300">AI Insights</div>
                        <div className="text-[11px] text-slate-500">Real-time behavior analysis and coaching</div>
                      </div>
                    </div>
                    <LockIcon className="w-5 h-5 text-[#475569]" />
                  </div>

                  <div className="flex items-center justify-between group">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-slate-400 group-hover:text-sky-400 transition-colors">
                        <span className="material-symbols-outlined text-[20px]">mail</span>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-300">Weekly Email Reports</div>
                        <div className="text-[11px] text-slate-500">Deep dive into your focus metrics weekly</div>
                      </div>
                    </div>
                    <LockIcon className="w-5 h-5 text-[#475569]" />
                  </div>
                </div>

                <div className="mt-8 rounded-2xl p-[1px] bg-gradient-to-r from-[#2563EB] to-[#7C3AED] relative">
                  <div className="absolute -top-3 right-3 bg-[#0f172a] text-[10px] font-black px-2 py-1 rounded-lg border border-slate-700">✦ PREMIUM</div>
                  <div className="bg-[#151b2d] rounded-2xl p-6 relative overflow-hidden">
                    <div className="relative z-10 w-2/3">
                      <h4 className="text-base font-bold mb-2">Unlock AI-powered productivity</h4>
                      <p className="text-xs text-slate-400 mb-0">Get access to personalized insights and automated tracking.</p>
                    </div>
                    <div className="absolute right-0 top-0 bottom-0 w-1/2 flex items-center justify-center opacity-40">
                      <div className="text-[10px] font-black text-sky-400/50 blur-[1px] transform rotate-[-5deg]">You are 30% more productive than last week</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="glass-card rounded-[2rem] p-8 relative overflow-hidden">
                  <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-sky-400">notifications</span>
                      <span className="text-base font-bold">Notifications</span>
                    </div>
                    <Toggle 
                      enabled={settings.notifications.enabled}
                      onChange={(v) => {
                        if (!isPremium) return openPremiumModal('notifications');
                        updateSetting(['notifications', 'enabled'], v);
                      }}
                    />
                  </div>

                  <div className={`space-y-6 ${!isPremium ? 'opacity-40' : ''}`}>
                    <div>
                      <label className="text-[10px] font-black text-slate-500 tracking-widest uppercase block mb-3">Frequency</label>
                      <div className="flex gap-2">
                        {frequencyOptions.map((f) => (
                          <button
                            key={f}
                            type="button"
                            disabled={!isPremium}
                            onClick={() => updateSetting(['notifications', 'frequency'], f)}
                            className={`flex-1 py-2 rounded-lg text-xs font-bold border transition-all ${settings.notifications.frequency === f ? 'bg-sky-400/10 border-sky-400 text-sky-400' : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'}`}
                          >
                            {f[0].toUpperCase() + f.slice(1)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-black text-slate-500 tracking-widest uppercase">Trigger Rule</label>
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] text-slate-400">Notify after</span>
                        <div className="w-12 h-10 bg-slate-800 rounded-lg flex items-center justify-center border border-slate-700">
                          <input
                            type="number"
                            min="1"
                            disabled={!isPremium}
                            className="w-full bg-transparent text-center text-sm font-bold focus:outline-none" 
                            value={settings.notifications.triggerAfterMinutes}
                            onChange={(e) => updateSetting(['notifications', 'triggerAfterMinutes'], Number(e.target.value || 1))}
                          />
                        </div>
                        <span className="text-[11px] text-slate-400">mins distraction</span>
                      </div>
                    </div>
                  </div>
                  {!isPremium && (
                    <div className="absolute top-4 right-4 bg-[#1e293b] border border-[#334155] text-[#94a3b8] rounded-full px-3 py-1 text-[11px] font-semibold flex items-center gap-1">
                      <LockIcon className="w-3.5 h-3.5 text-slate-400" />
                      Premium Only
                    </div>
                  )}
                </div>

                <div className="glass-card rounded-[2rem] p-8 relative overflow-hidden">
                  <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-sky-400">ac_unit</span>
                      <span className="text-base font-bold">Screen Freeze</span>
                    </div>
                    <Toggle 
                      enabled={settings.screenFreeze.enabled}
                      onChange={(v) => {
                        if (!isPremium) return openPremiumModal('screenFreeze');
                        updateSetting(['screenFreeze', 'enabled'], v);
                      }}
                    />
                  </div>

                  <div className={`space-y-6 ${!isPremium ? 'opacity-40' : ''}`}>
                    <div>
                      <label className="text-[10px] font-black text-slate-500 tracking-widest uppercase block mb-3">Trigger Condition</label>
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-slate-400">After</span>
                        <div className="flex gap-2">
                          <div className="w-14 h-10 bg-slate-800 rounded-lg flex items-center justify-center border border-slate-700">
                             <input
                              type="number"
                              min="1"
                              disabled={!isPremium}
                              className="w-full bg-transparent text-center text-sm font-bold focus:outline-none" 
                              value={settings.screenFreeze.triggerValue ?? settings.screenFreeze.triggerAfterMinutes ?? 10}
                              onChange={(e) => updateSetting(['screenFreeze', 'triggerValue'], Number(e.target.value || 1))}
                            />
                          </div>
                          <select
                            disabled={!isPremium}
                            className="h-10 bg-slate-800 rounded-lg border border-slate-700 text-sm font-bold text-slate-300 px-2 focus:outline-none"
                            value={settings.screenFreeze.triggerUnit || 'minutes'}
                            onChange={(e) => updateSetting(['screenFreeze', 'triggerUnit'], e.target.value)}
                          >
                            <option value="minutes">mins</option>
                            <option value="seconds">secs</option>
                          </select>
                        </div>
                        <span className="text-[11px] text-slate-400">distracted</span>
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-black text-slate-500 tracking-widest uppercase block mb-3">Duration</label>
                      <div className="flex gap-2 mb-4">
                        {freezeDurationOptions.map((d) => (
                          <button
                            key={d}
                            type="button"
                            disabled={!isPremium}
                            onClick={() => updateSetting(['screenFreeze', 'duration'], d)}
                            className={`flex-1 py-2 rounded-lg text-xs font-bold border transition-all ${settings.screenFreeze.duration === d ? 'bg-sky-400 border-sky-400 text-[#0b0c14]' : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'}`}
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center justify-between" title="Allow users to dismiss freeze early">
                        <span className="text-[11px] text-slate-400">Allow skip</span>
                        <Toggle 
                          enabled={settings.screenFreeze.allowSkip}
                          onChange={(v) => {
                            if (!isPremium) return openPremiumModal('screenFreeze');
                            updateSetting(['screenFreeze', 'allowSkip'], v);
                          }}
                        />
                      </div>
                    </div>
                  </div>
                  {!isPremium && (
                    <div className="absolute top-4 right-4 bg-[#1e293b] border border-[#334155] text-[#94a3b8] rounded-full px-3 py-1 text-[11px] font-semibold flex items-center gap-1">
                      <LockIcon className="w-3.5 h-3.5 text-slate-400" />
                      Premium Only
                    </div>
                  )}
                </div>
              </div>

              <div className="glass-card rounded-[2rem] p-8">
                <div className="flex items-center gap-3 mb-8">
                  <span className="material-symbols-outlined text-sky-400">timer</span>
                  <span className="text-[10px] font-black text-slate-500 tracking-widest uppercase">Focus Session Parameters</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                  <div className="flex items-center justify-between bg-[#151b2d] rounded-2xl p-6 border border-white/5">
                    <div>
                      <div className="text-sm font-bold mb-1">Session Duration</div>
                      <div className="text-[11px] text-slate-500">Standard focus block length</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => updateSetting(['focusSession', 'duration'], Math.max(5, clampedFocusDuration - 5))}
                        className="w-8 h-8 rounded-full bg-[#1e293b] border border-[#334155] text-white text-lg leading-none"
                      >
                        -
                      </button>
                      <div className="w-14 h-12 bg-[#0b0c14] rounded-lg flex items-center justify-center border border-slate-700">
                        <input
                          type="number"
                          min="5"
                          max="90"
                          step="5"
                          className="w-full bg-transparent text-center text-lg font-black text-sky-400 focus:outline-none" 
                          value={settings.focusSession.duration}
                          onChange={(e) => {
                            const raw = Number(e.target.value || 5);
                            const capped = Math.min(90, Math.max(5, raw));
                            updateSetting(['focusSession', 'duration'], capped);
                          }}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => updateSetting(['focusSession', 'duration'], Math.min(90, clampedFocusDuration + 5))}
                        className="w-8 h-8 rounded-full bg-[#1e293b] border border-[#334155] text-white text-lg leading-none"
                      >
                        +
                      </button>
                      <span className="text-xs text-slate-400 font-bold">min</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between bg-[#151b2d] rounded-2xl p-6 border border-white/5">
                    <div>
                      <div className="text-sm font-bold mb-1">Auto-alert</div>
                      <div className="text-[11px] text-slate-500">Notify immediately when timer ends</div>
                    </div>
                    <Toggle 
                      enabled={settings.focusSession.autoAlert}
                      onChange={(v) => updateSetting(['focusSession', 'autoAlert'], v)}
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-between items-center pt-8 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => {
                    localStorage.clear();
                    navigate('/login');
                  }}
                  className="text-slate-500 text-sm font-bold flex items-center gap-2 hover:text-white transition-colors"
                >
                  <span className="material-symbols-outlined text-[20px]">logout</span>
                  Sign Out
                </button>
                <button 
                  onClick={() => {
                    if (window.confirm('Are you sure?')) {
                      localStorage.clear();
                      navigate('/login');
                    }
                  }}
                  className="text-red-500/50 text-sm font-bold flex items-center gap-2 hover:text-red-500 transition-colors"
                >
                  <span className="material-symbols-outlined text-[20px]">delete</span>
                  Delete Account
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className={`fixed left-1/2 -translate-x-1/2 bottom-6 z-50 transition-all duration-300 ${isDirty ? 'translate-y-0 opacity-100' : 'translate-y-20 opacity-0 pointer-events-none'}`}>
          <div className="w-[min(560px,92vw)] bg-[#1e293b] border border-[#334155] rounded-2xl px-5 py-4 flex items-center justify-between shadow-2xl">
            <div className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-sky-400" />
              Unsaved changes
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={discardChanges} className="px-4 py-2 rounded-lg text-sm font-semibold border border-slate-600 text-slate-300">
                Discard
              </button>
              <button type="button" onClick={applyNowToExtension} className="px-4 py-2 rounded-lg text-sm font-semibold border border-blue-500/40 text-blue-300">
                Apply Now
              </button>
              <button type="button" disabled={saving} onClick={saveSettings} className="px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-500 disabled:opacity-60">
                {saving ? 'Saving...' : 'Save →'}
              </button>
            </div>
          </div>
        </div>

        {premiumModal && (
          <div className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl bg-[#1e293b] border border-blue-500/30 p-6 text-white">
              <h3 className="text-lg font-bold mb-2">🔒 Premium Feature</h3>
              <p className="text-sm text-[#94a3b8] mb-5">
                {premiumModal === 'notifications'
                  ? 'Browser notifications are available on Premium plan'
                  : 'Screen Freeze is available on Premium plan'}
              </p>
              <div className="space-y-2 text-sm mb-6">
                <div>✓ Distraction alerts</div>
                <div>✓ Focus milestones</div>
                <div>✓ Session summaries</div>
              </div>
              <button
                type="button"
                onClick={handleUpgrade}
                className="w-full rounded-xl bg-[#2563EB] py-3 text-sm font-bold mb-2"
              >
                Upgrade — ₹299/mo
              </button>
              <button
                type="button"
                onClick={() => setPremiumModal(null)}
                className="w-full rounded-xl border border-[#334155] py-3 text-sm font-semibold text-[#94a3b8]"
              >
                Maybe later
              </button>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
