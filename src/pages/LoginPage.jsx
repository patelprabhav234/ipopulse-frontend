import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Lock, LogIn, ShieldCheck } from 'lucide-react';
import { fetchAuthStatus, loginOwner, setupOwner } from '../services/ipoService';
import { getAuthToken, saveAuthSession, subscribeAuthChange } from '../utils/authStorage';

function validateOwnerPassword(password) {
  if (!password || password.length < 12) {
    return 'Password must be at least 12 characters.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must include at least one uppercase letter.';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must include at least one lowercase letter.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must include at least one digit.';
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return 'Password must include at least one special character (symbol).';
  }
  return '';
}

export default function LoginPage({ onAuthenticated, authChecking = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from?.pathname;
  const fromSearch = location.state?.from?.search || '';
  const redirectTo = fromPath && fromPath !== '/login' ? `${fromPath}${fromSearch}` : '/';

  const [initialized, setInitialized] = useState(null);
  const [checking, setChecking] = useState(true);
  const [statusError, setStatusError] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('IpoPulse Owner');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadStatus = useCallback(async () => {
    setChecking(true);
    setStatusError('');
    try {
      const res = await fetchAuthStatus();
      setInitialized(Boolean(res?.initialized));
    } catch (err) {
      setStatusError(err.message || 'Unable to reach authentication server.');
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (getAuthToken()) {
      navigate(redirectTo, { replace: true });
      return undefined;
    }

    const unsubscribe = subscribeAuthChange(({ token }) => {
      if (token) {
        navigate(redirectTo, { replace: true });
      }
    });

    loadStatus();

    return unsubscribe;
  }, [navigate, redirectTo, loadStatus]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (initialized === null) return;

    setError('');
    if (!initialized) {
      const validationMsg = validateOwnerPassword(password);
      if (validationMsg) {
        setError(validationMsg);
        return;
      }
    }

    setSubmitting(true);
    try {
      const result = initialized
        ? await loginOwner(email, password)
        : await setupOwner(email, password, displayName);

      saveAuthSession(result.token, result.user);
      if (onAuthenticated) {
        onAuthenticated(result.user);
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      if (!initialized && err.status === 403) {
        setInitialized(true);
      }
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  const isLoading = checking || authChecking;
  const headingText = isLoading
    ? 'Checking IpoPulse Access'
    : initialized === false
      ? 'Initialize Owner Account'
      : 'Sign in to IpoPulse';

  return (
    <div style={{ minHeight: '75vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="card" style={{ width: '100%', maxWidth: 420, padding: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <span className="brand-dot" />
          <h1 style={{ margin: 0, fontSize: '1.35rem' }}>{headingText}</h1>
        </div>
        <p style={{ margin: '0 0 20px', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
          {isLoading
            ? 'Checking authentication status...'
            : statusError
              ? 'Could not verify server initialization status.'
              : initialized
                ? 'Enter your owner email and password to access live NSE/BSE feeds, alerts, and portfolio tools.'
                : 'No owner account exists yet. Create your single-user owner login (min 12 chars with uppercase, lowercase, digit, and symbol).'}
        </p>

        {statusError && (
          <div className="alert alert-error" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <span>{statusError}</span>
            <button type="button" className="btn btn-secondary" onClick={loadStatus} style={{ padding: '4px 10px', fontSize: '0.78rem' }}>
              Retry
            </button>
          </div>
        )}

        {error && <div className="alert alert-error">{error}</div>}

        {!isLoading && !statusError && initialized !== null && (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {!initialized && (
              <div className="form-field">
                <label htmlFor="auth-name">Display Name</label>
                <input
                  id="auth-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="form-field">
              <label htmlFor="auth-email">Owner Email</label>
              <input
                id="auth-email"
                type="email"
                placeholder="owner@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                type="password"
                placeholder={initialized ? 'Enter password' : 'Min 12 chars (A-z, 0-9, symbol)'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={initialized ? 'current-password' : 'new-password'}
                minLength={initialized ? 1 : 12}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting} style={{ marginTop: 6 }}>
              {initialized ? <LogIn size={15} style={{ marginRight: 6 }} /> : <ShieldCheck size={15} style={{ marginRight: 6 }} />}
              {submitting
                ? 'Authenticating...'
                : initialized
                  ? 'Sign In'
                  : 'Create Owner Account'}
            </button>
          </form>
        )}

        <div style={{ marginTop: 18, fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Lock size={12} /> Protected with ASP.NET Identity + 7-day refresh session
        </div>
      </div>
    </div>
  );
}
