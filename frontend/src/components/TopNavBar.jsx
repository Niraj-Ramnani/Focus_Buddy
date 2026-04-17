import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCurrentUser } from '../hooks/useCurrentUser';

export default function TopNavBar() {
  const { user } = useCurrentUser();
  const navigate = useNavigate();
  const [showNotifications, setShowNotifications] = useState(false);

  // Fallback info if user data is missing
  const userName = user?.name || 'mighty';
  const plan = user?.plan?.toUpperCase() || 'MIGHTY';
  const profilePic = user?.profilePic || null;
  const initials = userName.substring(0, 2).toUpperCase();

  // Mock notifications for now as requested "like ai suggestions"
  const notifications = [
    { id: 1, text: 'AI Suggestion: Take a 5 min break', type: 'ai', time: '10m ago' },
    { id: 2, text: 'You hit your focused goal today!', type: 'success', time: '1h ago' }
  ];

  return (
    <header 
      className="fixed top-0 right-0 z-40 flex items-center justify-end px-6 md:px-8 h-[76px] backdrop-blur-md transition-all duration-300" 
      style={{ 
        backgroundColor: 'var(--color-bg)', 
        borderBottom: '1px solid var(--color-border-faint)',
        width: 'calc(100% - var(--sidebar-width, 15rem))',
      }}
    >
      <div className="flex items-center gap-6">
        {/* Notification Bell */}
        <div className="relative">
          <button 
            className="relative flex items-center justify-center w-10 h-10 rounded-full hover:bg-surface-mid transition-colors outline-none"
            onClick={() => setShowNotifications(!showNotifications)}
          >
            <span className="material-symbols-outlined text-on-surface-muted text-[28px]" style={{ fontVariationSettings: "'FILL' 0, 'wght' 300, 'GRAD' 0, 'opsz' 24" }}>
              notifications
            </span>
            <span className="absolute top-[8px] right-[8px] w-[9px] h-[9px] bg-red-500 rounded-full border-2 border-[#121212]"></span>
          </button>

          {/* Notifications Dropdown */}
          {showNotifications && (
            <div className="absolute top-12 right-0 mt-2 w-72 rounded-xl border border-border-faint shadow-2xl py-2 z-50 animate-in fade-in slide-in-from-top-2" style={{ backgroundColor: '#1C1C1E' }}>
              <div className="px-4 py-2 border-b border-border-faint">
                <h4 className="text-on-surface font-bold text-sm">Notifications</h4>
              </div>
              <div className="max-h-[300px] overflow-y-auto">
                {notifications.map(notif => (
                  <div key={notif.id} className="px-4 py-3 hover:bg-surface-mid cursor-pointer transition-colors border-b border-border-faint last:border-0">
                    <p className="text-on-surface text-sm font-medium">{notif.text}</p>
                    <span className="text-xs text-on-surface-muted mt-1 inline-block">{notif.time}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Vertical Divider */}
        <div className="w-[1px] h-8 bg-surface-high opacity-30"></div>

        {/* User Profile Area */}
        <div 
          className="flex items-center gap-4 cursor-pointer hover:opacity-80 transition-opacity"
          onClick={() => navigate('/settings')}
        >
          {/* User Info */}
          <div className="flex flex-col items-end justify-center">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-[4px] text-[10px] font-bold tracking-wider" style={{ backgroundColor: 'rgba(56,189,248,0.1)', color: '#38bdf8' }}>
                {plan === 'PREMIUM' ? 'PRO' : plan}
              </span>
              <span className="text-on-surface font-bold text-[18px]">{userName}</span>
            </div>
            <span className="text-on-surface-muted text-[11px] font-bold uppercase tracking-widest mt-0.5">
              TODAY'S FOCUS: 100%
            </span>
          </div>

          {/* Avatar with ring */}
          <div className="relative">
            <div className="w-12 h-12 rounded-full p-[2px] bg-gradient-to-tr from-green-500 to-green-400 flex items-center justify-center">
              <div className="w-full h-full rounded-full overflow-hidden border-[2px] border-[#121212] bg-surface-high">
                {profilePic ? (
                  <img src={profilePic} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-primary-theme text-white text-sm font-bold">
                    {initials}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
