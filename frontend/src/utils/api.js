// Shared API utility — auto-attaches Authorization header from localStorage

export const authFetch = async (url, options = {}) => {
  const token = localStorage.getItem('focusbuddy_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };
  return fetch(url, { cache: 'no-store', ...options, headers });
};

export const getJSON = async (url) => {
  const res = await authFetch(url);
  if (!res.ok) throw new Error(`API error ${res.status}: ${url}`);
  return res.json();
};

export const postJSON = async (url, body) => {
  const res = await authFetch(url, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `API error ${res.status}`);
  }
  return res.json();
};

// Format seconds → "02h 14m" 
export const fmtDuration = (seconds) => {
  if (!seconds) return '00h 00m';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
};

// Format seconds → "2h 14m 5s"
export const fmtDurationLong = (seconds) => {
  if (!seconds) return '0h 0m';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return `${h > 0 ? h + 'h ' : ''}${m}m ${s}s`;
};
