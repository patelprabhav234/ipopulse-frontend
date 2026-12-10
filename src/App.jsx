import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import BacktestPage from './pages/BacktestPage';
import CommandCenterPage from './pages/CommandCenterPage';
import IpoDetailsPage from './pages/IpoDetailsPage';
import LoginPage from './pages/LoginPage';
import OperationsPage from './pages/OperationsPage';
import TrackerPage from './pages/TrackerPage';
import { logoutOwner, refreshAccessToken } from './services/ipoService';
import { getAuthToken, getStoredUser, subscribeAuthChange } from './utils/authStorage';

function RequireAuth({ authChecking, children }) {
  const location = useLocation();
  const token = getAuthToken();

  if (authChecking) {
    return (
      <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="muted">Restoring secure session...</div>
      </div>
    );
  }

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

export default function App() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [authChecking, setAuthChecking] = useState(() => !getAuthToken());
  const [user, setUser] = useState(() => getStoredUser());

  useEffect(() => {
    const unsubscribe = subscribeAuthChange(({ user: nextUser }) => {
      setUser(nextUser);
    });

    if (!getAuthToken()) {
      refreshAccessToken().finally(() => {
        setAuthChecking(false);
      });
    } else {
      setAuthChecking(false);
    }

    return unsubscribe;
  }, []);

  const handleApplicationsChanged = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  const handleLogout = useCallback(async () => {
    await logoutOwner();
    setUser(null);
  }, []);

  return (
    <BrowserRouter>
      <div className="app-shell">
        <Navbar
          blockedCapitalRefreshKey={refreshKey}
          user={user}
          onLogout={handleLogout}
        />
        <main className="main-container">
          <Routes>
            <Route path="/login" element={<LoginPage onAuthenticated={setUser} authChecking={authChecking} />} />
            <Route
              path="/"
              element={(
                <RequireAuth authChecking={authChecking}>
                  <CommandCenterPage />
                </RequireAuth>
              )}
            />
            <Route
              path="/ipo/:id"
              element={(
                <RequireAuth authChecking={authChecking}>
                  <IpoDetailsPage />
                </RequireAuth>
              )}
            />
            <Route
              path="/tracker"
              element={(
                <RequireAuth authChecking={authChecking}>
                  <TrackerPage />
                </RequireAuth>
              )}
            />
            <Route
              path="/backtest"
              element={(
                <RequireAuth authChecking={authChecking}>
                  <BacktestPage />
                </RequireAuth>
              )}
            />
            <Route
              path="/operations"
              element={(
                <RequireAuth authChecking={authChecking}>
                  <OperationsPage onApplicationsChanged={handleApplicationsChanged} />
                </RequireAuth>
              )}
            />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
