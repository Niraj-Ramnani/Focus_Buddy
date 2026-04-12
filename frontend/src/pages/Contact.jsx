import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { postJSON } from '../utils/api';
import { useToast } from '../components/Toast';

export default function Contact() {
  const { showToast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [loading, setLoading] = useState(false);

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.subject || !form.message) {
      showToast('Please fill all fields', 'warning');
      return;
    }
    setLoading(true);
    try {
      await postJSON('/api/mail/contact', form);
      showToast('Message sent successfully', 'success');
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (error) {
      showToast('Failed to send message', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-auth-mesh min-h-screen flex items-center justify-center p-6">
      <div className="card w-full max-w-xl p-8">
        <h1 className="text-2xl font-bold mb-2 text-on-surface">Contact Support</h1>
        <p className="text-sm text-on-surface-muted mb-6">Report a bug, request help, or share feedback.</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input className="input-theme w-full rounded-lg px-4 py-3" placeholder="Your name" value={form.name} onChange={(e) => update('name', e.target.value)} />
          <input className="input-theme w-full rounded-lg px-4 py-3" placeholder="Your email" value={form.email} onChange={(e) => update('email', e.target.value)} />
          <input className="input-theme w-full rounded-lg px-4 py-3" placeholder="Subject" value={form.subject} onChange={(e) => update('subject', e.target.value)} />
          <textarea className="input-theme w-full rounded-lg px-4 py-3 min-h-32" placeholder="Describe your issue..." value={form.message} onChange={(e) => update('message', e.target.value)} />
          <button type="submit" disabled={loading} className="btn-primary w-full rounded-lg py-3 font-semibold disabled:opacity-60">
            {loading ? 'Sending...' : 'Send Message'}
          </button>
        </form>
        <Link to="/login" className="inline-block mt-5 text-sm text-primary-theme font-semibold">Back</Link>
      </div>
    </div>
  );
}
