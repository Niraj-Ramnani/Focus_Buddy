import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { postJSON } from '../utils/api';
import { useToast } from '../components/Toast';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) {
      showToast('Please enter your email', 'warning');
      return;
    }
    setLoading(true);
    try {
      await postJSON('/api/auth/forgot-password', { email });
      showToast('If your account exists, reset link sent.', 'success');
    } catch (error) {
      showToast('Failed to send reset link', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-auth-mesh min-h-screen flex items-center justify-center p-6">
      <div className="card w-full max-w-md p-8">
        <h1 className="text-2xl font-bold mb-2 text-on-surface">Forgot Password</h1>
        <p className="text-sm text-on-surface-muted mb-6">Enter your email and we will send a reset link.</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className="input-theme w-full rounded-lg px-4 py-3"
          />
          <button type="submit" disabled={loading} className="btn-primary w-full rounded-lg py-3 font-semibold disabled:opacity-60">
            {loading ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>
        <Link to="/login" className="inline-block mt-5 text-sm text-primary-theme font-semibold">Back to login</Link>
      </div>
    </div>
  );
}
