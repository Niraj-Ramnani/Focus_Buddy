import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { GoogleLogin } from '@react-oauth/google';

export default function Login() {
  const navigate = useNavigate();
  const { isDark, toggle } = useTheme();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [modalContent, setModalContent] = useState(null);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      let data;
      const ct = res.headers.get('content-type');
      if (ct && ct.includes('application/json')) {
        data = await res.json();
      } else {
        data = { message: 'Server error or offline' };
      }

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
        setError(data.message || 'Login failed: Invalid email or password');
      }
    } catch (err) {
      console.error(err);
      setError('Network error — could not reach backend');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: credentialResponse.credential }),
      });
      let data;
      const ct = res.headers.get('content-type');
      if (ct && ct.includes('application/json')) {
        data = await res.json();
      } else {
        data = { message: 'Server error or offline' };
      }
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
        setError(data.message || 'Google Login failed');
      }
    } catch (err) {
      console.error(err);
      setError('Network error — could not reach backend');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-auth-mesh min-h-screen flex flex-col font-body" style={{ color: 'var(--color-on-surface)' }}>

      {/* Ambient blobs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute top-[-10%] right-[-5%] w-80 h-80 rounded-full blur-[120px]"
          style={{ backgroundColor: 'var(--color-primary-glow)' }} />
        <div className="absolute bottom-[-10%] left-[-5%] w-96 h-96 rounded-full blur-[140px]"
          style={{ backgroundColor: 'var(--color-primary-glow)', opacity: 0.4 }} />
      </div>

      {/* Header */}
      <header className="relative z-10 w-full max-w-7xl mx-auto flex items-center justify-between px-8 py-6">
        <Link to="/" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center btn-primary">
            <span className="material-symbols-outlined text-white" style={{ fontVariationSettings: "'FILL' 1" }}>bolt</span>
          </div>
          <span className="font-headline text-2xl font-extrabold tracking-tighter" style={{ color: 'var(--color-on-surface)' }}>
            FocusBuddy
          </span>
        </Link>
        <div className="flex items-center gap-6">
          <nav className="hidden md:flex items-center gap-6">
            <Link className="text-sm font-medium transition-colors" style={{ color: 'var(--color-on-surface-muted)' }} to="#">Features</Link>
            <Link className="text-sm font-medium transition-colors" style={{ color: 'var(--color-on-surface-muted)' }} to="#">Pricing</Link>
            <Link className="text-sm font-semibold transition-colors" style={{ color: 'var(--color-primary)' }} to="#">Help</Link>
          </nav>
          {/* Theme toggle */}
          <button
            onClick={toggle}
            title={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}
            className="w-9 h-9 rounded-lg flex items-center justify-center transition-all hover:scale-110"
            style={{ backgroundColor: 'var(--color-surface-mid)', color: 'var(--color-primary)' }}
          >
            <span className="material-symbols-outlined text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
          </button>
        </div>
      </header>

      {/* Card */}
      <main className="relative z-10 flex-grow flex items-center justify-center px-6 pb-6">
        <div className="w-full max-w-[460px]">
          <div className="mb-10 text-center">
            <h1 className="font-headline text-4xl font-extrabold tracking-tight mb-2" style={{ color: 'var(--color-on-surface)' }}>
              Welcome back
            </h1>
            <p className="text-base" style={{ color: 'var(--color-on-surface-muted)' }}>
              Sign in to your productivity sanctuary.
            </p>
          </div>

          <div className="card p-8">
            {error && (
              <div className="chip-error mb-4 px-4 py-3 rounded-lg text-sm font-medium">
                {error}
              </div>
            )}

            <form className="space-y-5" onSubmit={handleLogin}>
              {/* Email */}
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold" style={{ color: 'var(--color-on-surface)' }} htmlFor="email">
                  Email Address
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-[20px]"
                    style={{ color: 'var(--color-on-surface-faint)' }}>mail</span>
                  <input
                    id="email"
                    type="email"
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input-theme w-full rounded-lg py-3.5 pl-11 pr-4 text-sm"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-semibold" style={{ color: 'var(--color-on-surface)' }} htmlFor="password">
                    Password
                  </label>
                  <Link className="text-xs font-semibold" style={{ color: 'var(--color-primary)' }} to="/forgot-password">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-[20px]"
                    style={{ color: 'var(--color-on-surface-faint)' }}>lock</span>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-theme w-full rounded-lg py-3.5 pl-11 pr-12 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 transition-colors"
                    style={{ color: 'var(--color-on-surface-faint)' }}
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Remember me */}
              <div className="flex items-center gap-3">
                <input
                  id="remember"
                  type="checkbox"
                  className="w-4 h-4 rounded cursor-pointer accent-[var(--color-primary)]"
                />
                <label className="text-sm font-medium cursor-pointer" style={{ color: 'var(--color-on-surface-muted)' }} htmlFor="remember">
                  Keep me signed in
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full py-3.5 rounded-xl font-bold text-sm disabled:opacity-60"
              >
                {loading ? 'Signing in…' : 'Sign In to FocusBuddy'}
              </button>
            </form>

            {/* Divider */}
            <div className="mt-7 flex items-center gap-4">
              <div className="h-px flex-1" style={{ backgroundColor: 'var(--color-border-faint)' }} />
              <span className="text-xs font-semibold tracking-widest uppercase" style={{ color: 'var(--color-on-surface-faint)' }}>
                Or continue with
              </span>
              <div className="h-px flex-1" style={{ backgroundColor: 'var(--color-border-faint)' }} />
            </div>

            <div className="mt-5 flex justify-center w-full">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() => setError('Google Login Failed')}
                theme={isDark ? 'filled_black' : 'outline'}
                size="large"
                shape="rectangular"
              />
            </div>
          </div>

          <p className="mt-8 text-center text-sm font-medium" style={{ color: 'var(--color-on-surface-muted)' }}>
            Don't have an account?{' '}
            <Link className="font-bold" style={{ color: 'var(--color-primary)' }} to="/signup">
              Create one free
            </Link>
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full py-5 border-t" style={{ borderColor: 'var(--color-border-faint)' }}>
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center px-8 gap-4">
          <span className="text-sm font-bold" style={{ color: 'var(--color-on-surface-muted)' }}>
            © 2024 FocusBuddy Inc.
          </span>
          <div className="flex items-center gap-6">
            <button onClick={() => setModalContent('privacy')} className="text-xs font-medium transition-colors" style={{ color: 'var(--color-on-surface-faint)' }}>Privacy</button>
            <button onClick={() => setModalContent('terms')} className="text-xs font-medium transition-colors" style={{ color: 'var(--color-on-surface-faint)' }}>Terms</button>
            <Link to="/contact" className="text-xs font-medium transition-colors" style={{ color: 'var(--color-on-surface-faint)' }}>
              Contact
            </Link>
          </div>
        </div>
      </footer>

      {/* Styles for scrollbar */}
      <style>{`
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
