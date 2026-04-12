import { useState } from 'react';
import { authFetch } from '../utils/api';

export function useRazorpay({ user, updateUser, showToast, onSuccess }) {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleUpgrade = async () => {
    if (!window.Razorpay) {
      showToast('Payment SDK not loaded', 'error');
      return;
    }

    setLoading(true);
    try {
      const orderRes = await authFetch('/api/payment/create-order', { method: 'POST' });
      const orderData = await orderRes.json();
      if (!orderRes.ok) throw new Error(orderData.error || 'Could not create order');

      const options = {
        key: orderData.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'FocusBuddy',
        description: 'Premium Plan - 1 Month',
        order_id: orderData.orderId,
        prefill: {
          name: user?.name || '',
          email: user?.email || ''
        },
        theme: { color: '#2563EB' },
        modal: {
          ondismiss: () => setLoading(false)
        },
        handler: async (response) => {
          try {
            const verifyRes = await authFetch('/api/payment/verify', {
              method: 'POST',
              body: JSON.stringify(response)
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.success) {
              throw new Error(verifyData.error || 'Payment verification failed');
            }

            setSuccess(true);
            updateUser((prev) => ({ ...prev, plan: 'premium' }));
            showToast('🎉 Welcome to Premium!', 'success');
            if (onSuccess) await onSuccess();
          } catch (error) {
            showToast(error.message || 'Payment verification failed', 'error');
          } finally {
            setLoading(false);
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (resp) => {
        const msg = resp?.error?.description || 'Payment failed. Try again.';
        showToast(msg, 'error');
        setLoading(false);
      });
      rzp.open();
    } catch (error) {
      showToast(error.message || 'Payment failed. Try again.', 'error');
      setLoading(false);
    }
  };

  return { handleUpgrade, loading, success };
}
