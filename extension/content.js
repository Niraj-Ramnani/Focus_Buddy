let idleTimer;
let isIdle = false;
let isDetached = false;

// Time in ms of inactivity before declaring idle
const IDLE_TIMEOUT = 10000; 
const activityEvents = ['mousemove', 'keydown', 'scroll', 'click'];

const cleanup = () => {
  isDetached = true;
  clearTimeout(idleTimer);
  activityEvents.forEach(evt => {
    document.removeEventListener(evt, resetIdleTimer, true);
  });
};

const safeSendMessage = (msg) => {
  if (isDetached) return;
  
  // Instantly cleanup if the browser deleted the chrome API object
  if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) {
    cleanup();
    return;
  }

  try {
    const p = chrome.runtime.sendMessage(msg);
    if (p && p.catch) p.catch(() => {});
  } catch (e) {
    cleanup(); // Permanently disconnect this ghost script
  }
};

const resetIdleTimer = () => {
  if (isDetached) return;
  clearTimeout(idleTimer);
  
  if (isIdle) {
    isIdle = false;
    safeSendMessage({ action: 'IDLE_STATUS', isIdle: false });
  }

  idleTimer = setTimeout(() => {
    isIdle = true;
    safeSendMessage({ action: 'IDLE_STATUS', isIdle: true });
  }, IDLE_TIMEOUT);
};

// Bind activity events
activityEvents.forEach(evt => {
  document.addEventListener(evt, resetIdleTimer, true);
});

window.addEventListener('message', (event) => {
  if (event.source !== window || !event.data || event.data.type !== 'FOCUS_BUDDY_ACTION') return;
  safeSendMessage({ action: event.data.action, token: event.data.token });
});

// Initialize on load
resetIdleTimer();
