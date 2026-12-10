import { NavLink, useNavigate } from 'react-router-dom';
import { Activity, BarChart3, BellRing, CalendarClock, LogOut } from 'lucide-react';
import { getAuthToken } from '../utils/authStorage';
import { isIndianMarketHoursNow } from '../utils/formatters';

export default function Navbar({ user = null, onLogout = null }) {
  const navigate = useNavigate();
  const isAuthenticated = Boolean(getAuthToken());
  const marketOpen = isIndianMarketHoursNow();

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <NavLink to="/" className="brand">
          <span className="brand-dot" />
          <span>IpoPulse</span>
          <span className="badge badge-blue">NSE</span>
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
            Alerts
          </NavLink>
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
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
