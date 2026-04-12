/**
 * FocusBuddy Popup
 * ─────────────────
 * Uses the BACKEND as the single source of truth for all session state.
 * Polls /api/session/active every second to keep the timer perfectly in sync
 * with the dashboard. Background.js only handles tab-activity tracking.
 */

const API = 'http://localhost:5000/api';

// ── backend session state ──────────────────────────────
let sessionData   = null;  // { _id, startTime, isPaused, pausedSeconds, elapsedSeconds }
let localTickBase = 0;     // timestamp of last poll that returned elapsedSeconds
let localElapsed  = 0;     // elapsedSeconds at that poll
let tickRunning   = false; // guard: only one tick interval at a time
let authToken     = null;
let isAuthenticated = false;

// --- API Helper ---
const apiFetch = async (url, options = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    ...(authToken ? { 'Authorization': `Bearer ${authToken}` } : {}),
    ...(options.headers || {}),
  };
  return fetch(url, { ...options, headers });
};

// ── DOM refs ──────────────────────────────────────────
const el = {
  statusDot:         document.getElementById('statusDot'),
  statusText:        document.getElementById('statusText'),
  sessionTimer:      document.getElementById('sessionTimer'),
  currentDomain:     document.getElementById('currentDomain'),
  siteStatus:        document.getElementById('siteStatus'),
  alertsSection:     document.getElementById('alertsSection'),
  btnStart:          document.getElementById('btnStart'),
  btnPause:          document.getElementById('btnPause'),
  btnStop:           document.getElementById('btnStop'),
  btnDashboard:      document.getElementById('btnDashboard'),
  toggleTracking:    document.getElementById('toggleTracking'),
  statFocusedTime:   document.getElementById('statFocusedTime'),
  statDistractedTime:document.getElementById('statDistractedTime'),
  focusScoreText:    document.getElementById('focusScoreText'),
  focusScoreBar:     document.getElementById('focusScoreBar'),
  authWarning:       document.getElementById('authWarning'),
};

function setAuthUIState(authed) {
  isAuthenticated = !!authed;
  el.authWarning.classList.toggle('hidden', isAuthenticated);

  el.btnStart.disabled = !isAuthenticated;
  el.btnPause.disabled = !isAuthenticated;
  el.btnStop.disabled = !isAuthenticated;
  el.toggleTracking.disabled = !isAuthenticated;

  if (!isAuthenticated) {
    el.toggleTracking.checked = false;
    el.statusDot.className = 'dot stopped';
    el.statusText.textContent = 'Sign in required';
    el.sessionTimer.textContent = '00:00:00';
    el.currentDomain.textContent = '—';
    el.siteStatus.textContent = '-';
    el.siteStatus.className = 'site-status';
  }
}

// ── Helpers ───────────────────────────────────────────
function fmt(secs) {
  const s = Math.max(0, Math.floor(secs));
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${h}:${m}:${ss}`;
}

function fmtDur(secs) {
  if (!secs || secs <= 0) return '0m';
  if (secs < 60) return '<1m';
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

// ── Timer tick: smooth update between polls ─────────
function startTick() {
  if (tickRunning) return; // already ticking
  tickRunning = true;
  const id = setInterval(() => {
    if (!sessionData || sessionData.isPaused) {
      clearInterval(id);
      tickRunning = false;
      return;
    }
    const extraSecs = (Date.now() - localTickBase) / 1000;
    el.sessionTimer.textContent = fmt(localElapsed + extraSecs);
  }, 250);
}

// ── Render UI from current sessionData ───────────────
function renderUI() {
  if (!isAuthenticated) {
    return;
  }
  const running = !!sessionData && !sessionData.isPaused;
  const paused  = !!sessionData && sessionData.isPaused;
  const stopped = !sessionData;

  // Status dot + text
  if (running) {
    el.statusDot.className = 'dot active';
    el.statusText.textContent = 'Active';
  } else if (paused) {
    el.statusDot.className = 'dot paused';
    el.statusText.textContent = 'Paused';
  } else {
    el.statusDot.className = 'dot stopped';
    el.statusText.textContent = 'Stopped';
  }

  // Buttons
  el.btnStart.textContent = paused ? 'Resume' : 'Start';
  el.btnStart.style.display = (stopped || paused) ? 'inline-block' : 'none';
  el.btnPause.style.display  = running ? 'inline-block' : 'none';
  el.btnStop.style.display   = (running || paused) ? 'inline-block' : 'none';

  // Toggle
  el.toggleTracking.checked = !stopped;

  // Timer display (paused → show frozen elapsed; stopped → 00:00:00)
  if (paused) {
    el.sessionTimer.textContent = fmt(sessionData.elapsedSeconds);
  } else if (stopped) {
    el.sessionTimer.textContent = '00:00:00';
  }
  // running is handled by the tick interval

  // Site info from background state (best-effort)
  chrome.runtime.sendMessage({ action: 'GET_STATE' }, (bgState) => {
    if (bgState && bgState.currentTab && running) {
      try {
        const url = new URL(bgState.currentTab.url);
        el.currentDomain.textContent = url.hostname;
        const last = bgState.lastSiteClassification;
        const sameDomain = last?.domain && last.domain === url.hostname;
        if (sameDomain && last.classification) {
          const isDist = last.classification === 'distracted';
          const isFocused = last.classification === 'focused';
          el.siteStatus.textContent = isDist ? 'Distracted' : isFocused ? 'Focused' : 'Neutral';
          el.siteStatus.className = isDist ? 'site-status distracted' : 'site-status';
          if (last.source) {
            el.siteStatus.title = `Classified via ${last.source}`;
          }
        } else {
          el.siteStatus.textContent = 'Analyzing...';
          el.siteStatus.className = 'site-status';
          el.siteStatus.title = 'Waiting for backend classification';
        }
      } catch {
        el.currentDomain.textContent = 'System Page';
        el.siteStatus.textContent = '-';
        el.siteStatus.className = 'site-status';
      }
    } else {
      el.currentDomain.textContent = running ? 'No Active Site' : '—';
      el.siteStatus.textContent = '-';
      el.siteStatus.className = 'site-status';
    }
  });
}

// ── Poll backend for session state ────────────────────
async function pollSession() {
  if (!isAuthenticated) return;
  try {
    const res = await apiFetch(`${API}/session/active`);
    if (!res.ok) { sessionData = null; tickRunning = false; renderUI(); return; }

    const data = await res.json();

    if (data && data._id) {
      sessionData = data;
      if (!data.isPaused) {
        // Anchor the local tick to the server's elapsedSeconds
        localElapsed  = data.elapsedSeconds || 0;
        localTickBase = Date.now();
        startTick(); // no-op if already ticking
      } else {
        // Paused: stop ticking, show frozen value
        tickRunning = false;
        el.sessionTimer.textContent = fmt(data.elapsedSeconds || 0);
      }
    } else {
      sessionData = null;
      tickRunning = false;
      el.sessionTimer.textContent = '00:00:00';
    }
    renderUI();
  } catch (e) {
    // Backend unreachable — keep showing last known state
  }
}

// ── Today's stats ──────────────────────────────────────
async function fetchStats() {
  if (!isAuthenticated) return;
  try {
    const res = await apiFetch(`${API}/dashboard/today`);
    if (!res.ok) return;
    const data = await res.json();
    const focused   = data.focusedTime    || 0;
    const distracted = data.distractedTime || 0;
    const total     = data.totalTime      || 0;

    el.statFocusedTime.textContent    = fmtDur(focused);
    el.statDistractedTime.textContent = fmtDur(distracted);

    const meaningfulTotal = focused + distracted;
    const pct = meaningfulTotal > 0 ? Math.round((focused / meaningfulTotal) * 100) : (total > 0 ? Math.round((focused / total) * 100) : 0);
    el.focusScoreText.textContent = `${pct}%`;
    el.focusScoreBar.style.width  = `${pct}%`;
  } catch { /* silent */ }
}

// ── Button actions ────────────────────────────────────
el.btnStart.addEventListener('click', async () => {
  if (!isAuthenticated) return;
  el.btnStart.disabled = true;
  try {
    await chrome.runtime.sendMessage({ action: sessionData && sessionData.isPaused ? 'RESUME_SESSION' : 'START_SESSION' });
    await pollSession();
    await fetchStats();
  } catch (e) { console.error(e); }
  el.btnStart.disabled = false;
});

el.btnPause.addEventListener('click', async () => {
  if (!isAuthenticated) return;
  el.btnPause.disabled = true;
  try {
    await chrome.runtime.sendMessage({ action: 'PAUSE_SESSION' });
    await pollSession();
    await fetchStats();
  } catch (e) { console.error(e); }
  el.btnPause.disabled = false;
});

el.btnStop.addEventListener('click', async () => {
  if (!isAuthenticated) return;
  el.btnStop.disabled = true;
  try {
    await chrome.runtime.sendMessage({ action: 'STOP_SESSION' });
    sessionData = null;
    tickRunning = false;
    el.sessionTimer.textContent = '00:00:00';
    el.alertsSection.innerHTML = '';
    renderUI();
    fetchStats();
  } catch (e) { console.error(e); }
  el.btnStop.disabled = false;
});

el.btnDashboard.addEventListener('click', () => {
  chrome.tabs.create({ url: 'http://localhost:5173/dashboard' });
});

el.toggleTracking.addEventListener('change', (e) => {
  if (e.target.checked) {
    el.btnStart.click();
  } else {
    el.btnPause.click();
  }
});

// ── Boot ──────────────────────────────────────────────
chrome.storage.local.get(['authToken'], (res) => {
  authToken = res.authToken || null;
  setAuthUIState(!!authToken);
  if (authToken) {
    pollSession();
    fetchStats();
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local' || !changes.authToken) return;
  authToken = changes.authToken.newValue || null;
  setAuthUIState(!!authToken);
  if (authToken) {
    pollSession();
    fetchStats();
  } else {
    sessionData = null;
  }
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.action === 'UPDATE_STATE') {
    renderUI();
    fetchStats();
  }
});

setInterval(pollSession, 1000);
setInterval(fetchStats, 5000); // refresh stats every 5s for near real-time UI
