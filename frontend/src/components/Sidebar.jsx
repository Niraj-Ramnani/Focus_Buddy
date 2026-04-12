import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';

export default function Sidebar() {
  const location = useLocation();
  const currentPath = location.pathname;
  const { isDark, toggle } = useTheme();
  const [user, setUser] = useState({ name: 'User', email: '', plan: 'free', profilePic: null });
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    const savedUser = localStorage.getItem('focusbuddy_user');
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    }
  }, []);

  useEffect(() => {
    // Determine target width: 5.5rem (~88px) for collapsed, 15rem (~240px) for expanded
    const sidebarWidth = isCollapsed ? '5.5rem' : '15rem';
    document.documentElement.style.setProperty('--sidebar-width', sidebarWidth);
  }, [isCollapsed]);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) setIsMobileOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('focusbuddy_token');
    localStorage.removeItem('focusbuddy_user');
  };

  const navItems = [
    { name: 'Dashboard',   path: '/dashboard', icon: 'dashboard' },
    { name: 'Sessions',    path: '/sessions',  icon: 'timer' },
    { name: 'AI Insights', path: '/insights',  icon: 'psychology' },
    { name: 'Reports',     path: '/analytics', icon: 'leaderboard' },
    { name: 'Settings',    path: '/settings',  icon: 'settings' },
  ];

  return (
    <>
      <button
        onClick={() => setIsMobileOpen(true)}
        className="lg:hidden fixed top-4 left-4 z-40 w-10 h-10 rounded-xl border flex items-center justify-center"
        style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border-faint)' }}
      >
        <span className="material-symbols-outlined text-[20px]">menu</span>
      </button>

      {isMobileOpen && (
        <button
          onClick={() => setIsMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/30 lg:hidden"
          aria-label="Close menu overlay"
        />
      )}

      <aside
        className={`h-screen fixed left-0 top-0 flex flex-col py-6 z-50 overflow-y-auto scrollbar-thin transition-all duration-300 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
        style={{
          width: isCollapsed ? '5.5rem' : '15rem',
          backgroundColor: 'var(--color-sidebar-bg)',
        }}
      >
      {/* Brand & Toggle */}
      <div className={`flex items-center ${isCollapsed ? 'justify-center mx-auto' : 'px-5'} mb-6 mt-1`}>
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/10 text-[var(--color-sidebar-text)]"
        >
          <span className="material-symbols-outlined text-[24px]">menu</span>
        </button>
        {!isCollapsed && (
          <Link to="/" className="flex items-center gap-3 ml-3 min-w-0">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'var(--color-primary)' }}>
              <span className="material-symbols-outlined text-white text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>bolt</span>
            </div>
            <span className="text-[17px] font-bold tracking-tight text-sidebar shadow-sm">FocusBuddy</span>
          </Link>
        )}
      </div>

      {/* Theme toggle row */}
      {isCollapsed ? (
        <div className="flex justify-center mb-6">
          <button onClick={toggle} title={isDark ? 'Light mode' : 'Dark mode'} className="w-10 h-10 rounded-full flex items-center justify-center transition-all hover:bg-white/10 text-sidebar">
            <span className="material-symbols-outlined text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between px-5 mb-6">
          <span
            className="text-[10px] font-semibold tracking-[0.12em] uppercase rounded-md px-2.5 py-1 border"
            style={{ color: '#60A5FA', backgroundColor: 'rgba(37,99,235,0.2)', borderColor: 'rgba(37,99,235,0.3)' }}
          >
            DEEP WORK MODE
          </span>
          <button
            onClick={toggle}
            title={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}
            className="w-8 h-8 rounded-md flex items-center justify-center transition-all hover:scale-110"
            style={{
              backgroundColor: 'rgba(255,255,255,0.08)',
              color: 'var(--color-sidebar-text)',
            }}
          >
            <span className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
          </button>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 space-y-1 mt-2">
        {navItems.map((item) => {
          const isActive = currentPath === item.path;
          return (
            <Link
              key={item.name}
              to={item.path}
              title={isCollapsed ? item.name : undefined}
              className={`sidebar-item ${isActive ? 'active' : ''} ${isCollapsed ? 'flex-col !gap-1 !px-0 !py-3 !mx-2 justify-center rounded-xl' : ''}`}
              style={isCollapsed && isActive ? { borderRadius: '12px', marginLeft: '8px', marginRight: '8px' } : {}}
            >
              <span
                className="material-symbols-outlined text-[22px]"
                style={{
                  color: isActive ? 'var(--color-primary)' : '#6B7280',
                  fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0",
                }}
              >
                {item.icon}
              </span>
              {isCollapsed ? (
                <span className="text-[10px] leading-tight" style={{ fontWeight: isActive ? 600 : 400, marginTop: '2px' }}>{item.name}</span>
              ) : (
                <span style={{ fontWeight: isActive ? 500 : 400 }}>{item.name}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {!isCollapsed && user.plan !== 'premium' && (
        <div className="px-5 mb-4 mt-4 mt-auto">
          <Link
            to="/settings"
            className="block rounded-lg border border-dashed px-3 py-3 transition-colors hover:border-[#4b5563]"
            style={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#94a3b8' }}
          >
            <div className="text-xs font-semibold leading-4 shrink-0">⬆ Upgrade to Premium</div>
            <div className="text-[12px] mt-1 opacity-90 shrink-0">Unlock AI features</div>
          </Link>
        </div>
      )}

      {/* Footer / Profile */}
      <div className={`pt-4 ${isCollapsed ? 'px-2 pb-4 mt-auto' : 'px-4 mt-4'} flex flex-col gap-2`} style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
        {isCollapsed ? (
          <Link to="/settings" className="flex justify-center mb-2 mx-auto" aria-label="Profile">
            {user.profilePic ? (
               <img src={user.profilePic} alt="Profile" className="w-10 h-10 rounded-full object-cover hover:ring-2 hover:ring-primary transition-all shadow-md" />
            ) : (
               <div className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-semibold text-white hover:ring-2 hover:ring-primary transition-all shadow-md" style={{ backgroundColor: 'var(--color-primary)' }}>
                 {(user.name || 'U').split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase()}
               </div>
            )}
          </Link>
        ) : (
          <div className="flex items-center gap-3 px-2 py-2.5 rounded-lg" style={{ backgroundColor: 'rgba(255,255,255,0.04)' }}>
            {user.profilePic ? (
               <img src={user.profilePic} alt="Profile" className="w-9 h-9 rounded-full object-cover shadow-sm bg-slate-800" />
            ) : (
               <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold text-white shadow-sm" style={{ backgroundColor: 'var(--color-primary)' }}>
                 {(user.name || 'U').split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase()}
               </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-medium truncate text-white">{user.name}</p>
              <p className="text-[11px] truncate" style={{ color: '#6B7280' }}>{user.email}</p>
            </div>
            <Link to="/settings" className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-white/10">
              <span className="material-symbols-outlined text-[16px]" style={{ color: '#9CA3AF' }}>settings</span>
            </Link>
          </div>
        )}
        <Link to="/login" onClick={handleLogout} className={`sidebar-item mt-2 ${isCollapsed ? '!px-0 justify-center !mx-2 rounded-xl mb-2' : ''}`} title={isCollapsed ? 'Logout' : undefined} style={isCollapsed ? { borderRadius: '12px' } : {}}>
          <span className="material-symbols-outlined text-[20px]" style={{ color: '#6B7280' }}>logout</span>
          {!isCollapsed && <span>Logout</span>}
        </Link>
      </div>
      </aside>
    </>
  );
}
