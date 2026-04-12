import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { GoogleLogin } from '@react-oauth/google';
import Avatar from '../components/Avatar';

const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const CLOUDINARY_UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

export default function Signup() {
  const navigate = useNavigate();
  const { isDark, toggle } = useTheme();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Form Data
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: '',
    goal: '',
    dailyTarget: 6,
    profilePic: null,
    agreedToTerms: false
  });

  const [passwordStrength, setPasswordStrength] = useState({ score: 0, label: 'Weak', color: 'bg-red-500' });
  const [showPassword, setShowPassword] = useState(false);
  const [modalContent, setModalContent] = useState(null);

  // Password strength logic
  useEffect(() => {
    const pw = formData.password;
    if (!pw) {
      setPasswordStrength({ score: 0, label: 'Weak', color: 'bg-red-500' });
      return;
    }
    let s = 0;
    if (pw.length > 6) s++;
    if (pw.length > 10) s++;
    if (/[0-9]/.test(pw)) s++;
    if (/[^A-Za-z0-9]/.test(pw)) s++;

    if (s <= 1) setPasswordStrength({ score: 1, label: 'Weak', color: 'bg-red-500' });
    else if (s === 2) setPasswordStrength({ score: 2, label: 'Fair', color: 'bg-amber-500' });
    else if (s === 3) setPasswordStrength({ score: 3, label: 'Strong', color: 'bg-green-500' });
    else setPasswordStrength({ score: 4, label: 'Very Strong', color: 'bg-sky-400' });
  }, [formData.password]);

  const validateEmail = (email) => {
    return String(email)
      .toLowerCase()
      .match(/^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/);
  };

  const handleInputChange = (e) => {
    const { id, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [id]: type === 'checkbox' ? checked : value
    }));
  };

  const handlePillSelect = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET) {
      setError('Cloudinary is not configured.');
      return;
    }

    setLoading(true);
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
      setFormData(prev => ({ ...prev, profilePic: json.secure_url }));
    } catch (err) {
      console.error('Upload failed', err);
      setError(`Photo upload failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleNext = () => {
    if (!formData.name || formData.name.length < 2) {
      setError('Please enter a valid full name (min 2 characters).');
      return;
    }
    if (!validateEmail(formData.email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setError('');
    setStep(2);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.role || !formData.goal) {
      setError('Please select your role and primary goal.');
      return;
    }
    if (!formData.agreedToTerms) {
      setError('Please accept the terms to continue');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          password: formData.password,
          role: formData.role,
          goal: formData.goal,
          dailyTarget: formData.dailyTarget,
          profilePic: formData.profilePic
        }),
      });

      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('focusbuddy_token', data.token);
        localStorage.setItem('focusbuddy_user', JSON.stringify({
          name: data.name,
          email: data.email,
          role: data.role,
          profilePic: data.profilePic
        }));
        navigate('/dashboard');
      } else {
        setError(data.message || 'Registration failed. This email might already be registered.');
      }
    } catch (err) {
      console.error(err);
      setError('Network error — could not reach server');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: credentialResponse.credential }),
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('focusbuddy_token', data.token);
        localStorage.setItem('focusbuddy_user', JSON.stringify(data));
        navigate('/dashboard');
      } else {
        setError('Google authentication failed.');
      }
    } catch (err) {
      setError('Could not reach auth server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-auth-mesh min-h-screen flex flex-col font-body" style={{ color: 'var(--color-on-surface)' }}>
      {/* Header */}
      <header className="relative z-10 w-full max-w-7xl mx-auto flex items-center justify-between px-8 py-6">
        <Link to="/" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center btn-primary shadow-lg shadow-sky-400/20">
            <span className="material-symbols-outlined text-white" style={{ fontVariationSettings: "'FILL' 1" }}>bolt</span>
          </div>
          <span className="font-headline text-2xl font-extrabold tracking-tighter">FocusBuddy</span>
        </Link>
        <button onClick={toggle} className="w-10 h-10 rounded-xl flex items-center justify-center bg-surface-mid/30 text-primary-theme hover:scale-105 transition-all">
          <span className="material-symbols-outlined">{isDark ? 'light_mode' : 'dark_mode'}</span>
        </button>
      </header>

      {/* Main Form */}
      <main className="relative z-10 flex-grow flex items-center justify-center px-6 pb-20">
        <div className="w-full max-w-[420px]">
          <div className="text-center mb-10">
            <h1 className="text-4xl font-black mb-3 text-on-surface tracking-tight">Create your sanctuary</h1>
            <p className="text-on-surface-muted text-lg">Join us to start mastering your focus and time.</p>
          </div>

          <div className="card shadow-2xl border-[#1e293b] backdrop-blur-sm bg-[#0f172a] p-8">
            {/* Stepper */}
            <div className="flex items-center justify-center mb-10 gap-0">
              <div className="flex flex-col items-center">
                <div className="w-6 h-6 rounded-full bg-[#2563EB] flex items-center justify-center shadow-lg shadow-blue-500/20">
                  <span className="material-symbols-outlined text-white text-[14px] font-bold">check</span>
                </div>
                <span className="text-[10px] font-bold mt-2 text-[#2563EB] uppercase tracking-widest">Your Account</span>
              </div>
              
              <div className="flex-1 h-[2px] min-w-[60px] bg-[#2563EB] translate-y-[-11px]"></div>

              <div className="flex flex-col items-center">
                <div className="relative">
                  <div className="absolute inset-0 rounded-full border-2 border-[#2563EB]/30 blur-[2px] scale-125"></div>
                  <div className="w-6 h-6 rounded-full bg-[#2563EB] flex items-center justify-center relative z-10">
                    <span className="text-white text-[12px] font-black">2</span>
                  </div>
                </div>
                <span className="text-[10px] font-bold mt-2 text-white uppercase tracking-widest">Your Profile</span>
              </div>
            </div>

            {error && (
              <div className={`mb-6 p-4 rounded-xl text-sm font-semibold flex items-center gap-3 ${error.includes('Email already registered') || error.includes('Please accept') ? 'bg-red-500/10 text-red-400' : 'bg-red-500/10 text-red-400'}`}>
                <span className="material-symbols-outlined text-lg">error</span>
                {error}
                {error.includes('Email already registered') && <Link to="/login" className="underline ml-1">Sign in instead →</Link>}
              </div>
            )}

            {step === 1 ? (
              <div className="space-y-6">
                {/* Step 1 Fields */}
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold mb-1.5 ml-1">Full Name</label>
                    <div className="relative">
                      <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">person</span>
                      <input id="name" type="text" placeholder="John Doe" value={formData.name} onChange={handleInputChange} className="input-theme w-full rounded-xl py-4 pl-12" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-bold mb-1.5 ml-1">Email Address</label>
                    <div className="relative">
                      <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">mail</span>
                      <input id="email" type="email" placeholder="you@company.com" value={formData.email} onChange={handleInputChange} className="input-theme w-full rounded-xl py-4 pl-12" />
                      {validateEmail(formData.email) && (
                        <span className="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-green-500 select-none">check_circle</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-bold mb-1.5 ml-1">Password</label>
                    <div className="relative">
                      <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">lock</span>
                      <input id="password" type={showPassword ? 'text' : 'password'} placeholder="••••••••" value={formData.password} onChange={handleInputChange} className="input-theme w-full rounded-xl py-4 pl-12 pr-12" />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-sky-400 transition-colors">
                        <span className="material-symbols-outlined">{showPassword ? 'visibility_off' : 'visibility'}</span>
                      </button>
                    </div>
                    {/* Strength Bar */}
                    <div className="mt-2.5 px-1">
                      <div className="h-1 w-full bg-slate-800 rounded-full overflow-hidden flex gap-1">
                        {[1, 2, 3, 4].map(idx => (
                          <div key={idx} className={`h-full flex-1 transition-all duration-500 ${passwordStrength.score >= idx ? passwordStrength.color : 'bg-slate-700'}`}></div>
                        ))}
                      </div>
                      <div className="flex justify-between mt-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: passwordStrength.score > 0 ? 'inherit' : 'var(--color-on-surface-faint)' }}>{passwordStrength.label}</span>
                        <span className="text-[10px] text-slate-500 italic">Add numbers & symbols to strengthen</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-bold mb-1.5 ml-1">Confirm Password</label>
                    <div className="relative">
                      <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">verified_user</span>
                      <input id="confirmPassword" type="password" placeholder="••••••••" value={formData.confirmPassword} onChange={handleInputChange} className="input-theme w-full rounded-xl py-4 pl-12 pr-12" />
                      {formData.confirmPassword && (
                        <span className={`material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 select-none ${formData.password === formData.confirmPassword ? 'text-green-500' : 'text-red-500'}`}>
                          {formData.password === formData.confirmPassword ? 'check_circle' : 'cancel'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button onClick={handleNext} className="btn-primary w-full py-4 rounded-xl flex items-center justify-center gap-2 group">
                  Continue <span className="material-symbols-outlined group-hover:translate-x-1 transition-transform">arrow_forward</span>
                </button>

                <div className="flex items-center gap-4 py-2">
                  <div className="flex-1 h-px bg-slate-800"></div>
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Or sign up with</span>
                  <div className="flex-1 h-px bg-slate-800"></div>
                </div>

                <div className="flex justify-center">
                  <GoogleLogin 
                    onSuccess={handleGoogleSuccess} 
                    onError={() => setError('Google sign up failed')}
                    theme={isDark ? 'filled_black' : 'outline'}
                    size="large"
                    shape="rectangular"
                  />
                </div>

                <div className="text-center pt-2">
                  <p className="text-sm text-on-surface-muted italic font-medium">
                    Already have an account? <Link to="/login" className="text-sky-400 font-bold not-italic hover:underline underline-offset-4">Sign in →</Link>
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                <style>{`
                  .custom-slider::-webkit-slider-thumb {
                    appearance: none;
                    width: 18px;
                    height: 18px;
                    background: white;
                    border: 2px solid #2563EB;
                    border-radius: 50%;
                    box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.2);
                    cursor: pointer;
                    transition: all 0.2s;
                  }
                  .custom-slider::-webkit-slider-thumb:hover {
                    transform: scale(1.1);
                    box-shadow: 0 0 0 6px rgba(37, 99, 235, 0.3);
                  }
                  .custom-scrollbar::-webkit-scrollbar {
                    width: 6px;
                  }
                  .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                  }
                  .custom-scrollbar::-webkit-scrollbar-thumb {
                    background-color: #334155;
                    border-radius: 20px;
                  }
                `}</style>

                {/* Step 2 Profile Setup */}
                <div className="flex items-center gap-5">
                   <div className="relative">
                      <input type="file" id="photo-upload" className="hidden" accept="image/*" onChange={handleFileUpload} />
                      <label htmlFor="photo-upload" className="cursor-pointer block relative group">
                        <div className="w-[72px] h-[72px] rounded-full bg-[#2563EB] flex items-center justify-center border-2 border-dashed border-[#334155] text-white text-[22px] font-semibold overflow-hidden">
                          {formData.profilePic ? (
                            <img src={formData.profilePic} className="w-full h-full object-cover" alt="Profile" />
                          ) : (
                            formData.name ? formData.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) : 'NR'
                          )}
                        </div>
                        <div className="absolute inset-0 bg-slate-900/60 rounded-full opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all">
                          <span className="material-symbols-outlined text-white text-base">camera_alt</span>
                        </div>
                      </label>
                   </div>
                   <div className="flex-grow">
                      <p className="text-white text-[14px] font-medium leading-tight">Profile Photo</p>
                      <p className="text-[#94a3b8] text-[12px] leading-tight mt-1">Optional · We'll use your initials if skipped</p>
                   </div>
                   <label htmlFor="photo-upload" className="px-[14px] py-[6px] rounded-lg border border-[#334155] text-[#38bdf8] text-[12px] font-medium cursor-pointer hover:bg-[#334155]/30 transition-colors">
                      Upload
                   </label>
                </div>

                <div className="h-px bg-[#1e293b]"></div>

                {/* Role Pill Select */}
                <div className="mt-4">
                   <label className="block text-[#94a3b8] text-[11px] font-medium tracking-[1.5px] uppercase mb-3">Role</label>
                   <div className="grid grid-cols-2 gap-[10px]">
                      {[
                        { label: 'Student', icon: '🎓' },
                        { label: 'Remote Worker', icon: '💼' },
                        { label: 'Freelancer', icon: '💻' },
                        { label: 'Developer', icon: '⚡' }
                      ].map(role => {
                        const isSelected = formData.role === role.label;
                        return (
                          <button 
                            key={role.label} 
                            onClick={() => handlePillSelect('role', role.label)}
                            className={`flex items-center justify-between p-[10px_16px] rounded-[10px] text-[13px] font-medium border transition-all ${isSelected ? 'border-[#2563EB] border-[1.5px] bg-[#1e3a5f] text-white' : 'border-[#334155] bg-[#1e293b] text-[#94a3b8] hover:border-[#475569]'}`}
                          >
                            <span className="flex items-center gap-2">
                              {role.icon} {role.label}
                            </span>
                            {isSelected && <span className="material-symbols-outlined text-[#38bdf8] text-[16px]">check</span>}
                          </button>
                        );
                      })}
                   </div>
                </div>

                <div className="h-px bg-[#1e293b]"></div>

                {/* Goal Pill Select */}
                <div className="mt-4">
                   <label className="block text-[#94a3b8] text-[11px] font-medium tracking-[1.5px] uppercase mb-3">Primary Goal</label>
                   <div className="grid grid-cols-1 gap-[10px]">
                      {[
                        { label: 'Improve Focus', icon: '🎯' },
                        { label: 'Track My Time', icon: '⏱' },
                        { label: 'Reduce Distractions', icon: '🧠' }
                      ].map(goal => {
                        const isSelected = formData.goal === goal.label;
                        return (
                          <button 
                            key={goal.label} 
                            onClick={() => handlePillSelect('goal', goal.label)}
                            className={`flex items-center justify-between p-[10px_16px] rounded-[10px] text-[13px] font-medium border transition-all ${isSelected ? 'border-[#2563EB] border-[1.5px] bg-[#1e3a5f] text-white' : 'border-[#334155] bg-[#1e293b] text-[#94a3b8] hover:border-[#475569]'}`}
                          >
                            <span className="flex items-center gap-2">
                              {goal.icon} {goal.label}
                            </span>
                            {isSelected && <span className="material-symbols-outlined text-[#38bdf8] text-[16px]">check</span>}
                          </button>
                        );
                      })}
                   </div>
                </div>

                <div className="h-px bg-[#1e293b]"></div>

                {/* Daily Target Slider */}
                <div className="mt-4">
                  <div className="flex justify-between items-center mb-4">
                    <label className="text-white text-[14px] font-medium">Daily Focus Target</label>
                    <div className="bg-[#1e3a5f] text-[#38bdf8] text-[13px] font-semibold px-3 py-1 rounded-[20px] border border-[#2563EB]/40">
                      {formData.dailyTarget}h / day
                    </div>
                  </div>
                  <div className="relative group">
                    <input 
                      id="dailyTarget" 
                      type="range" 
                      min="1" 
                      max="12" 
                      value={formData.dailyTarget} 
                      onChange={handleInputChange} 
                      style={{
                        background: `linear-gradient(to right, #2563EB ${(formData.dailyTarget - 1) / 11 * 100}%, #334155 ${(formData.dailyTarget - 1) / 11 * 100}%)`
                      }}
                      className="w-full h-[6px] rounded-lg appearance-none cursor-pointer custom-slider" 
                    />
                    <div className="flex justify-between mt-2">
                      <span className="text-[#475569] text-[11px]">1h</span>
                      <span className="text-[#475569] text-[11px]">12h</span>
                    </div>
                  </div>
                </div>

                <div className="h-px bg-[#1e293b] mt-4"></div>

                <div className="space-y-5 pt-4">
                  <div className="space-y-1">
                    <label className="flex items-start gap-3 cursor-pointer group">
                      <div className="relative mt-0.5">
                        <input 
                          type="checkbox" 
                          id="agreedToTerms" 
                          checked={formData.agreedToTerms} 
                          onChange={handleInputChange} 
                          className="peer hidden" 
                        />
                        <div className="w-[18px] h-[18px] rounded-[5px] border-2 border-[#334155] bg-transparent peer-checked:bg-[#2563EB] peer-checked:border-[#2563EB] transition-all flex items-center justify-center">
                          <span className="material-symbols-outlined text-white text-[14px] font-black scale-0 peer-checked:scale-100 transition-transform">check</span>
                        </div>
                      </div>
                      <span className="text-[13px] text-slate-400 leading-tight">
                        I agree to the <button type="button" onClick={(e) => { e.preventDefault(); setModalContent('terms'); }} className="text-[#38bdf8] hover:underline underline-offset-2">Terms of Service</button> and <button type="button" onClick={(e) => { e.preventDefault(); setModalContent('privacy'); }} className="text-[#38bdf8] hover:underline underline-offset-2">Privacy Policy</button>
                      </span>
                    </label>
                    <div className="pl-[31px] flex items-center gap-1.5 text-[#475569] text-[11px]">
                      <span className="material-symbols-outlined text-[12px]">lock</span>
                      Your data is encrypted and never sold.
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 mt-8">
                    <button 
                      onClick={handleSubmit} 
                      disabled={loading || !formData.agreedToTerms} 
                      className={`w-full h-[48px] rounded-[12px] bg-[#2563EB] text-white text-[15px] font-semibold transition-all hover:bg-[#1d4ed8] active:scale-[0.98] ${(!formData.agreedToTerms || loading) ? 'opacity-40 cursor-not-allowed' : ''}`}
                    >
                       {loading ? 'Creating account…' : 'Create My Account →'}
                    </button>
                    <button 
                      onClick={() => setStep(1)} 
                      className="w-full h-[44px] rounded-[12px] bg-transparent border border-[#334155] text-[#94a3b8] text-[14px] hover:bg-[#1e293b] hover:text-white transition-all flex items-center justify-center gap-2"
                    >
                       ← Back
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="relative z-10 w-full py-8 border-t border-slate-800/50">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center px-8 gap-4">
            <span className="text-xs font-bold text-slate-500">© 2026 FocusBuddy Inc.</span>
            <div className="flex items-center gap-6">
              <button onClick={() => setModalContent('privacy')} className="text-xs font-bold text-slate-600 hover:text-sky-400 transition-colors uppercase tracking-widest">PRIVACY</button>
              <button onClick={() => setModalContent('terms')} className="text-xs font-bold text-slate-600 hover:text-sky-400 transition-colors uppercase tracking-widest">TERMS</button>
              <Link to="/contact" className="text-xs font-bold text-slate-600 hover:text-sky-400 transition-colors uppercase tracking-widest">CONTACT</Link>
            </div>
          </div>
      </footer>

      {/* Terms/Privacy Modal */}
      {modalContent && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#0f172a] border border-[#1e293b] rounded-2xl w-full max-w-lg p-6 shadow-2xl relative animate-in zoom-in-95 duration-200">
            <button onClick={() => setModalContent(null)} className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors">
              <span className="material-symbols-outlined">close</span>
            </button>
            <h2 className="text-2xl font-bold mb-4 text-white">
              {modalContent === 'terms' ? 'Terms of Service' : 'Privacy Policy'}
            </h2>
            <div className="text-slate-300 text-sm space-y-4 max-h-[60vh] overflow-y-auto pr-4 custom-scrollbar">
              {modalContent === 'terms' ? (
                <>
                  <p>Welcome to FocusBuddy! By creating an account and using our services, you agree to the following terms.</p>
                  <h3 className="text-white font-semibold text-base mt-2">1. Use of Service</h3>
                  <p>You agree to use FocusBuddy for its intended purpose of productivity tracking and focus enhancement. You must not use the service for any illegal or unauthorized purpose.</p>
                  <h3 className="text-white font-semibold text-base mt-2">2. Account Responsibility</h3>
                  <p>You are responsible for maintaining the security of your account and password. FocusBuddy cannot and will not be liable for any loss or damage from your failure to comply with this security obligation.</p>
                  <h3 className="text-white font-semibold text-base mt-2">3. Subscription and Billing</h3>
                  <p>Our Free Tier gives you access to basic focus tracking. Premium features, when available, will require a paid subscription. You will be billed according to the plan you choose.</p>
                  <h3 className="text-white font-semibold text-base mt-2">4. Termination</h3>
                  <p>We may suspend or terminate your account if you violate any of these terms.</p>
                </>
              ) : (
                <>
                  <p>Your privacy is important to us. This Privacy Policy explains how we collect, use, and protect your data.</p>
                  <h3 className="text-white font-semibold text-base mt-2">1. Information We Collect</h3>
                  <p>We collect information you provide directly, such as your name, email, and profile details. We also securely collect session data to provide you with productivity insights.</p>
                  <h3 className="text-white font-semibold text-base mt-2">2. How We Use Information</h3>
                  <p>Your data is used specifically to provide, maintain, and improve FocusBuddy. We use AI insights to give you actionable productivity feedback.</p>
                  <h3 className="text-white font-semibold text-base mt-2">3. Data Security</h3>
                  <p>Your data is encrypted in transit and at rest. We do not sell your personal data to third parties.</p>
                  <h3 className="text-white font-semibold text-base mt-2">4. Your Rights</h3>
                  <p>You have the right to access, update, or delete your personal information at any time from your account settings.</p>
                </>
              )}
            </div>
            <div className="mt-6 pt-4 border-t border-[#1e293b] flex justify-end">
              <button onClick={() => setModalContent(null)} className="px-5 py-2 rounded-xl bg-[#2563EB] text-white font-semibold hover:bg-[#1d4ed8] transition-colors">
                I Understand
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
