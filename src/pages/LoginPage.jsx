import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Lock, LogIn, ShieldCheck } from 'lucide-react';
import { fetchAuthStatus, loginOwner, setupOwner } from '../services/ipoService';
import { getAuthToken, saveAuthSession } from '../utils/authStorage';

export default function LoginPage({ onAuthenticated }) {
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/';

  const [initialized, setInitialized] = useState(true);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('IpoPulse Owner');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (getAuthToken()) {
      navigate(redirectTo, { replace: true });
      return;
    }

    let active = true;
    fetchAuthStatus()
      .then((res) => {
        if (active) setInitialized(Boolean(res?.initialized));
      })
      .catch(() => {
        if (active) setInitialized(true);
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, [navigate, redirectTo]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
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
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ minHeight: '75vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="card" style={{ width: '100%', maxWidth: 420, padding: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <span className="brand-dot" />
          <h1 style={{ margin: 0, fontSize: '1.35rem' }}>
            {initialized ? 'Sign in to IpoPulse' : 'Initialize Owner Account'}
          </h1>
        </div>
        <p style={{ margin: '0 0 20px', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
          {checking
            ? 'Checking authentication status...'
            : initialized
              ? 'Enter your owner email and password to access live NSE/BSE feeds, alerts, and portfolio tools.'
              : 'No owner account exists yet. Create your single-user owner login (min 12 chars with uppercase, lowercase, digit, and symbol).'}
        </p>

        {error && <div className="alert alert-error">{error}</div>}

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
              placeholder={initialized ? 'Enter password' : 'Minimum 8 characters'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={initialized ? 'current-password' : 'new-password'}
              minLength={initialized ? 1 : 8}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting || checking} style={{ marginTop: 6 }}>
            {initialized ? <LogIn size={15} style={{ marginRight: 6 }} /> : <ShieldCheck size={15} style={{ marginRight: 6 }} />}
            {submitting
              ? 'Authenticating...'
              : initialized
                ? 'Sign In'
                : 'Create Owner Account'}
          </button>
        </form>

        <div style={{ marginTop: 18, fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Lock size={12} /> Protected with BCrypt + 7-day signed JWT
        </div>
      </div>
    </div>
  );
}
