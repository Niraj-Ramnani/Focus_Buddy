import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

const ToastContext = createContext(null);

const TYPE_STYLES = {
  success: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300',
  error: 'bg-red-500/15 border-red-400/40 text-red-300',
  info: 'bg-blue-500/15 border-blue-400/40 text-blue-300',
  warning: 'bg-amber-500/15 border-amber-400/40 text-amber-300'
};

const ToastItem = ({ toast }) => {
  const typeClass = TYPE_STYLES[toast.type] || TYPE_STYLES.info;
  return (
    <div
      className={`pointer-events-auto min-w-[260px] max-w-[360px] rounded-xl border px-4 py-3 shadow-xl backdrop-blur-sm ${typeClass} animate-[toast-in_240ms_ease-out]`}
    >
      <p className="text-sm font-semibold">{toast.message}</p>
    </div>
  );
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    const nextToast = { id, message, type };
    setToasts((prev) => [...prev, nextToast]);

    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 3000);
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      <style>{`
        @keyframes toast-in {
          from { opacity: 0; transform: translateX(24px); }
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style>
      {children}
      <div className="fixed top-6 right-6 z-[100] flex flex-col gap-3 pointer-events-none">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return context;
};

export default ToastItem;
