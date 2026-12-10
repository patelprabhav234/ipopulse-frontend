import { clearAuthSession, getAuthToken, saveAuthSession } from '../utils/authStorage';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/ipos';
const API_ROOT = API_BASE.replace(/\/ipos\/?$/, '');

let inflightRefreshPromise = null;

export function getSignalRHubUrl() {
  if (import.meta.env.VITE_SIGNALR_HUB_URL) {
    return import.meta.env.VITE_SIGNALR_HUB_URL;
  }
  const baseOrigin = API_ROOT.replace(/\/api\/?$/, '');
  return `${baseOrigin}/hubs/ipo-live`;
}

export async function refreshAccessToken() {
  if (inflightRefreshPromise) {
    return inflightRefreshPromise;
  }

  const tokenAtStart = getAuthToken();

  inflightRefreshPromise = (async () => {
    try {
      const response = await fetch(`${API_ROOT}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        if (getAuthToken() === tokenAtStart) {
          clearAuthSession();
        }
        return null;
      }

      const data = await response.json();
      if (!data?.token) {
        if (getAuthToken() === tokenAtStart) {
          clearAuthSession();
        }
        return null;
      }

      saveAuthSession(data.token, data.user);
      return data.token;
    } catch {
      if (getAuthToken() === tokenAtStart) {
        clearAuthSession();
      }
      return null;
    } finally {
      inflightRefreshPromise = null;
    }
  })();

  return inflightRefreshPromise;
}

async function requestJson(url, options = {}, hasRetried = false) {
  const isFormData = typeof window !== 'undefined' && options.body instanceof window.FormData;
  const token = getAuthToken();
  const headers = isFormData
    ? { ...(options.headers || {}) }
    : { 'Content-Type': 'application/json', ...(options.headers || {}) };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    credentials: 'include',
    headers,
  });

  const shouldSkipRefresh = ['/auth/login', '/auth/setup', '/auth/refresh', '/auth/status', '/auth/logout']
    .some((path) => url.includes(path));

  if (response.status === 401 && !shouldSkipRefresh) {
    if (!hasRetried) {
      const refreshedToken = await refreshAccessToken();
      if (refreshedToken) {
        return requestJson(url, options, true);
      }
    }

    clearAuthSession();
    if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
      window.location.assign('/login');
    }
    throw new Error('Session expired. Please sign in again.');
  }

  if (!response.ok) {
    let message = `HTTP ${response.status}`;
    try {
      const errBody = await response.json();
      if (errBody?.message) {
        message = errBody.message;
      } else if (errBody?.errors && typeof errBody.errors === 'object') {
        const flatErrors = Object.values(errBody.errors).flat().filter(Boolean);
        if (flatErrors.length > 0) {
          message = flatErrors.join(' ');
        }
      } else if (errBody?.title) {
        message = errBody.title;
      }
    } catch {
      // ignore non-JSON error body
    }
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

export function fetchActiveIpos() {
  return requestJson(`${API_BASE}/active`);
}

export function fetchUpcomingIpos() {
  return requestJson(`${API_BASE}/upcoming`);
}

export function fetchClosedIpos() {
  return requestJson(`${API_BASE}/closed`);
}

export function fetchIpoDetails(id) {
  return requestJson(`${API_BASE}/${id}/details`);
}

export function evaluateIpo(id, payload) {
  return requestJson(`${API_BASE}/${id}/evaluate`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function syncLiveIpos() {
  return requestJson(`${API_BASE}/sync-now`, {
    method: 'POST',
  });
}

export function fetchSyncHealth() {
  return requestJson(`${API_BASE}/health`);
}

export function analyzeIpoRhp(id, { file, rhpUrl }) {
  const formData = new window.FormData();
  if (file) {
    formData.append('file', file);
  }
  if (rhpUrl) {
    formData.append('rhpUrl', rhpUrl);
  }

  return requestJson(`${API_BASE}/${id}/analyze-rhp`, {
    method: 'POST',
    body: formData,
  });
}

// Phase 3: Day-3 Alerts
export function fetchAlertRules() {
  return requestJson(`${API_ROOT}/alerts/rules`);
}

export function createAlertRule(payload) {
  return requestJson(`${API_ROOT}/alerts/rules`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAlertRule(id, payload) {
  return requestJson(`${API_ROOT}/alerts/rules/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteAlertRule(id) {
  return requestJson(`${API_ROOT}/alerts/rules/${id}`, {
    method: 'DELETE',
  });
}

export function fetchAlertLogs() {
  return requestJson(`${API_ROOT}/alerts/logs`);
}

export function sendTestAlertEmail(recipientEmail) {
  return requestJson(`${API_ROOT}/alerts/test-email`, {
    method: 'POST',
    body: JSON.stringify({ recipientEmail: recipientEmail || null }),
  });
}

// Phase 3: GMP Backtester
export function fetchBacktestSummary() {
  return requestJson(`${API_ROOT}/backtest/summary`);
}

export function recordListingOutcome(ipoId, payload) {
  return requestJson(`${API_ROOT}/backtest/${ipoId}/outcome`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// Phase 3: Multi-PAN Applications & Registrar Tracker
export function fetchApplications(params = {}) {
  const qs = new URLSearchParams();
  if (params.ipoId) qs.set('ipoId', params.ipoId);
  if (params.status) qs.set('status', params.status);
  const query = qs.toString();
  return requestJson(`${API_ROOT}/applications${query ? `?${query}` : ''}`);
}

export function fetchApplicationsSummary() {
  return requestJson(`${API_ROOT}/applications/summary`);
}

export function createApplication(payload) {
  return requestJson(`${API_ROOT}/applications`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateApplicationStatus(id, status) {
  return requestJson(`${API_ROOT}/applications/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function deleteApplication(id) {
  return requestJson(`${API_ROOT}/applications/${id}`, {
    method: 'DELETE',
  });
}

// Auth
export function fetchAuthStatus() {
  return requestJson(`${API_ROOT}/auth/status`);
}

export function loginOwner(email, password) {
  return requestJson(`${API_ROOT}/auth/login`, {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function setupOwner(email, password, displayName) {
  return requestJson(`${API_ROOT}/auth/setup`, {
    method: 'POST',
    body: JSON.stringify({ email, password, displayName }),
  });
}

export function fetchCurrentOwner() {
  return requestJson(`${API_ROOT}/auth/me`);
}

export async function logoutOwner() {
  clearAuthSession();
  try {
    await fetch(`${API_ROOT}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // ignore network errors during logout; local session is already cleared
  }
}
