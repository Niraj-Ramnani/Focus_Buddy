import React, { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { postJSON } from '../utils/api';
import { useToast } from '../components/Toast';

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!password || password.length < 6) {
      showToast('Password must be at least 6 characters', 'warning');
      return;
    }
    if (password !== confirmPassword) {
      showToast('Passwords do not match', 'warning');
      return;
    }

    setLoading(true);
    try {
      await postJSON('/api/auth/reset-password', { token, password });
      showToast('Password reset successful', 'success');
      navigate('/login');
    } catch (error) {
      showToast('Reset link is invalid or expired', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-auth-mesh min-h-screen flex items-center justify-center p-6">
      <div className="card w-full max-w-md p-8">
        <h1 className="text-2xl font-bold mb-2 text-on-surface">Reset Password</h1>
        <p className="text-sm text-on-surface-muted mb-6">Set your new password.</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password"
            className="input-theme w-full rounded-lg px-4 py-3"
          />
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm password"
            className="input-theme w-full rounded-lg px-4 py-3"
          />
          <button type="submit" disabled={loading} className="btn-primary w-full rounded-lg py-3 font-semibold disabled:opacity-60">
            {loading ? 'Updating...' : 'Reset Password'}
          </button>
        </form>
        <Link to="/login" className="inline-block mt-5 text-sm text-primary-theme font-semibold">Back to login</Link>
      </div>
    </div>
  );
}
