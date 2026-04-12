import { useState, useEffect } from 'react';
import { getJSON } from '../utils/api';

// Returns { user: { name, email } | null, loading }
// Fetches /api/auth/me once on mount; returns null if no token or request fails.
export function useCurrentUser() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('focusbuddy_token');
    if (!token) { setLoading(false); return; }

    getJSON('/api/auth/me')
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  return { user, loading };
}
