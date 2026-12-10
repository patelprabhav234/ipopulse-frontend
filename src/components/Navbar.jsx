import { useCallback, useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Activity, BarChart3, BellRing, CalendarClock, LogOut, Wifi } from 'lucide-react';
import { useIpoLiveStream } from '../hooks/useIpoLiveStream';
import { fetchApplicationsSummary, fetchSyncHealth } from '../services/ipoService';
import { getAuthToken } from '../utils/authStorage';
import { isIndianMarketHoursNow } from '../utils/formatters';

function getStatusBadgeClass(status) {
  if (status === 'Live') return 'badge-green';
  if (status === 'Cached – Retrying') return 'badge-amber';
  return 'badge-neutral';
}

function formatBlockedCapital(amount) {
  const num = Number(amount || 0);
  if (num >= 100000) {
    return `₹${(num / 100000).toFixed(2)}L Blocked`;
  }
  return `₹${num.toLocaleString('en-IN')} Blocked`;
}

export default function Navbar({ blockedCapitalRefreshKey = 0, user = null, onLogout = null }) {
  const navigate = useNavigate();
  const isAuthenticated = Boolean(getAuthToken());
  const marketOpen = isIndianMarketHoursNow();
  const [health, setHealth] = useState(null);
  const [blockedCapital, setBlockedCapital] = useState(0);

  const loadHeaderStats = useCallback(async () => {
    try {
      const h = await fetchSyncHealth().catch(() => null);
      if (h) setHealth(h);

      if (getAuthToken()) {
        const appSummary = await fetchApplicationsSummary().catch(() => null);
        if (appSummary) setBlockedCapital(appSummary.totalActiveBlockedCapital || 0);
      }
    } catch {
      // ignore transient header poll errors
    }
  }, []);

  useEffect(() => {
    loadHeaderStats();
  }, [loadHeaderStats, blockedCapitalRefreshKey, isAuthenticated]);

  const { connectionState } = useIpoLiveStream({
    onSyncHealthChanged: (nextHealth) => setHealth(nextHealth),
    onFallbackPoll: loadHeaderStats,
    fallbackIntervalMs: 30000,
  });

  const wsBadgeClass = connectionState === 'connected'
    ? 'badge-green'
    : connectionState === 'reconnecting'
      ? 'badge-amber'
      : 'badge-neutral';

  const wsLabel = connectionState === 'connected'
    ? 'WS: Live'
    : connectionState === 'reconnecting'
      ? 'WS: Reconnecting'
      : 'Polling Fallback';

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <NavLink to="/" className="brand">
          <span className="brand-dot" />
          <span>IpoPulse</span>
          <span className="badge badge-blue">NSE + BSE</span>
        </NavLink>

        <nav className="nav-links" aria-label="Primary Navigation">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <Activity size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            Command Center
          </NavLink>
          <NavLink
            to="/tracker"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <CalendarClock size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            Upcoming &amp; Past
          </NavLink>
          <NavLink
            to="/backtest"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <BarChart3 size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            Backtester
          </NavLink>
          <NavLink
            to="/operations"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <BellRing size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            Alerts &amp; PANs
          </NavLink>
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {isAuthenticated && (
            <>
              <NavLink to="/operations" className="badge badge-amber" style={{ textDecoration: 'none' }}>
                {formatBlockedCapital(blockedCapital)}
              </NavLink>
              <span className={`badge ${wsBadgeClass}`}>
                <Wifi size={11} style={{ marginRight: 4 }} />
                {wsLabel}
              </span>
            </>
          )}
          <span className={`badge ${getStatusBadgeClass(health?.nseStatus)}`}>
            NSE: {health?.nseStatus || 'Initializing'}
          </span>
          <span className={`badge ${getStatusBadgeClass(health?.bseStatus)}`}>
            BSE: {health?.bseStatus || 'Initializing'}
          </span>
          <span className={`badge ${marketOpen ? 'badge-green' : 'badge-neutral'}`}>
            {marketOpen ? 'Market Live (IST)' : 'Off-Hours'}
          </span>
          {isAuthenticated && (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '4px 10px', fontSize: '0.78rem' }}
              title={user?.email || 'Sign out'}
              onClick={async () => {
                if (onLogout) await onLogout();
                navigate('/login');
              }}
            >
              <LogOut size={12} style={{ marginRight: 4 }} />
              Sign Out
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
