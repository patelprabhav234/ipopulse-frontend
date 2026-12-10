import { useCallback, useEffect, useState } from 'react';
import { BellRing, ExternalLink, Mail, Plus, Trash2, Wallet } from 'lucide-react';
import {
  createAlertRule,
  createApplication,
  deleteAlertRule,
  deleteApplication,
  fetchActiveIpos,
  fetchAlertLogs,
  fetchAlertRules,
  fetchApplications,
  fetchApplicationsSummary,
  fetchClosedIpos,
  sendTestAlertEmail,
  updateAlertRule,
  updateApplicationStatus,
} from '../services/ipoService';

function formatInr(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

export default function OperationsPage({ onApplicationsChanged }) {
  const [ipos, setIpos] = useState([]);
  const [applications, setApplications] = useState([]);
  const [appSummary, setAppSummary] = useState(null);
  const [rules, setRules] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [testEmailAddr, setTestEmailAddr] = useState('');
  const [sendingTest, setSendingTest] = useState(false);

  const [appForm, setAppForm] = useState({
    ipoMasterId: '',
    applicantAlias: '',
    category: 'Retail',
    lotsApplied: 1,
    registrarName: 'KFinTech',
  });

  const [ruleForm, setRuleForm] = useState({
    ipoMasterId: '',
    ruleName: 'Day-3 High Conviction Alert',
    minQibMultiple: 10,
    minTotalMultiple: 5,
    minGmpPercent: 15,
    triggerWindowStartIst: '13:30',
    triggerWindowEndIst: '15:30',
    isEnabled: true,
  });

  const loadAll = useCallback(async () => {
    try {
      setError('');
      const [active, closed, apps, summary, alertRules, alertLogs] = await Promise.all([
        fetchActiveIpos(),
        fetchClosedIpos(),
        fetchApplications(),
        fetchApplicationsSummary(),
        fetchAlertRules(),
        fetchAlertLogs(),
      ]);
      const allIpos = [...active, ...closed];
      setIpos(allIpos);
      setApplications(apps);
      setAppSummary(summary);
      setRules(alertRules);
      setLogs(alertLogs);

      if (allIpos.length > 0 && !appForm.ipoMasterId) {
        setAppForm((prev) => ({ ...prev, ipoMasterId: allIpos[0].id }));
      }
      if (onApplicationsChanged) {
        onApplicationsChanged(summary);
      }
    } catch (err) {
      setError(err.message || 'Failed to load portfolio & alerts.');
    } finally {
      setLoading(false);
    }
  }, [appForm.ipoMasterId, onApplicationsChanged]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleAddApplication(e) {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await createApplication({
        ipoMasterId: appForm.ipoMasterId,
        applicantAlias: appForm.applicantAlias,
        category: appForm.category,
        lotsApplied: Number(appForm.lotsApplied),
        registrarName: appForm.registrarName,
      });
      setAppForm((prev) => ({ ...prev, applicantAlias: '', lotsApplied: 1 }));
      setFeedback('Application logged.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Failed to create application.');
    }
  }

  async function handleStatusChange(id, status) {
    try {
      await updateApplicationStatus(id, status);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Failed to update status.');
    }
  }

  async function handleDeleteApp(id) {
    try {
      await deleteApplication(id);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Failed to delete application.');
    }
  }

  async function handleCreateRule(e) {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await createAlertRule({
        ipoMasterId: ruleForm.ipoMasterId || null,
        ruleName: ruleForm.ruleName,
        minQibMultiple: Number(ruleForm.minQibMultiple),
        minTotalMultiple: Number(ruleForm.minTotalMultiple),
        minGmpPercent: Number(ruleForm.minGmpPercent),
        triggerWindowStartIst: ruleForm.triggerWindowStartIst,
        triggerWindowEndIst: ruleForm.triggerWindowEndIst,
        isEnabled: ruleForm.isEnabled,
      });
      setFeedback('Day-3 alert rule created.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Failed to create alert rule.');
    }
  }

  async function handleToggleRule(rule) {
    try {
      await updateAlertRule(rule.id, {
        ipoMasterId: rule.ipoMasterId,
        ruleName: rule.ruleName,
        minQibMultiple: rule.minQibMultiple,
        minTotalMultiple: rule.minTotalMultiple,
        minGmpPercent: rule.minGmpPercent,
        triggerWindowStartIst: rule.triggerWindowStartIst,
        triggerWindowEndIst: rule.triggerWindowEndIst,
        isEnabled: !rule.isEnabled,
      });
      await loadAll();
    } catch (err) {
      setError(err.message || 'Failed to toggle rule.');
    }
  }

  async function handleDeleteRule(id) {
    try {
      await deleteAlertRule(id);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Failed to delete rule.');
    }
  }

  async function handleSendTestEmail() {
    setSendingTest(true);
    setError('');
    setFeedback('');
    try {
      const res = await sendTestAlertEmail(testEmailAddr.trim() || null);
      setFeedback(res.message || 'Test email sent.');
    } catch (err) {
      setError(err.message || 'SMTP test email failed.');
    } finally {
      setSendingTest(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Multi-PAN Applications &amp; Day-3 Alerts</h1>
          <p className="page-subtitle">
            Track alias-based IPO applications, registrar allotment links, blocked capital, and automated MailKit alerts.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      <div className="stats-grid" style={{ marginBottom: 20 }}>
        <div className="stat-card">
          <div className="stat-label">Active Blocked Capital</div>
          <div className="stat-value" style={{ color: 'var(--status-amber)' }}>
            {appSummary ? formatInr(appSummary.totalActiveBlockedCapital) : '--'}
          </div>
          <div className="stat-sub">Across OPEN &amp; pending CLOSED IPOs</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Applications</div>
          <div className="stat-value">{appSummary?.activeApplicationsCount ?? 0}</div>
          <div className="stat-sub">Awaiting allotment</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Allotted / Not Allotted</div>
          <div className="stat-value">
            <span style={{ color: 'var(--status-green)' }}>{appSummary?.allottedCount ?? 0}</span>
            {' / '}
            <span style={{ color: 'var(--text-muted)' }}>{appSummary?.notAllottedCount ?? 0}</span>
          </div>
          <div className="stat-sub">Historical allotment outcomes</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <h2 className="card-title">
            <Wallet size={16} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            Multi-PAN Application &amp; Registrar Tracker
          </h2>
        </div>

        <form onSubmit={handleAddApplication} className="form-grid" style={{ marginBottom: 16, alignItems: 'end' }}>
          <div className="form-field">
            <label htmlFor="app-ipo">IPO</label>
            <select
              id="app-ipo"
              value={appForm.ipoMasterId}
              onChange={(e) => setAppForm((p) => ({ ...p, ipoMasterId: e.target.value }))}
            >
              {ipos.map((ipo) => (
                <option key={ipo.id} value={ipo.id}>
                  {ipo.companyName} ({ipo.symbol})
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="app-alias">Applicant Alias (No raw PAN)</label>
            <input
              id="app-alias"
              type="text"
              placeholder="e.g. Family-A (Primary)"
              value={appForm.applicantAlias}
              onChange={(e) => setAppForm((p) => ({ ...p, applicantAlias: e.target.value }))}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="app-cat">Category</label>
            <select
              id="app-cat"
              value={appForm.category}
              onChange={(e) => setAppForm((p) => ({ ...p, category: e.target.value }))}
            >
              <option value="Retail">Retail</option>
              <option value="sNII">sNII</option>
              <option value="bNII">bNII</option>
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="app-lots">Lots</label>
            <input
              id="app-lots"
              type="number"
              min="1"
              value={appForm.lotsApplied}
              onChange={(e) => setAppForm((p) => ({ ...p, lotsApplied: e.target.value }))}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="app-reg">Registrar</label>
            <select
              id="app-reg"
              value={appForm.registrarName}
              onChange={(e) => setAppForm((p) => ({ ...p, registrarName: e.target.value }))}
            >
              <option value="KFinTech">KFinTech</option>
              <option value="LinkIntime">LinkIntime</option>
              <option value="Bigshare">Bigshare</option>
              <option value="Maashitla">Maashitla</option>
            </select>
          </div>
          <div>
            <button type="submit" className="btn btn-primary" disabled={!appForm.ipoMasterId}>
              <Plus size={14} style={{ marginRight: 4 }} /> Log Application
            </button>
          </div>
        </form>

        {loading ? (
          <div className="loading-state">Loading applications...</div>
        ) : applications.length === 0 ? (
          <div className="empty-state">No applications logged yet.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Applicant Alias</th>
                  <th>IPO</th>
                  <th>Category</th>
                  <th>Lots</th>
                  <th>Amount Blocked</th>
                  <th>Registrar</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((app) => (
                  <tr key={app.id}>
                    <td style={{ fontWeight: 600 }}>{app.applicantAlias}</td>
                    <td>{app.companyName} ({app.symbol})</td>
                    <td><span className="badge badge-blue">{app.category}</span></td>
                    <td className="mono">{app.lotsApplied}</td>
                    <td className="mono">{formatInr(app.amountBlocked)}</td>
                    <td>
                      <a
                        href={app.registrarUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        {app.registrarName} <ExternalLink size={12} />
                      </a>
                    </td>
                    <td>
                      <select
                        value={app.Status || app.status}
                        onChange={(e) => handleStatusChange(app.id, e.target.value)}
                      >
                        <option value="Applied">Applied</option>
                        <option value="Allotted">Allotted</option>
                        <option value="NotAllotted">NotAllotted</option>
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => handleDeleteApp(app.id)}
                        title="Delete application"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <h2 className="card-title">
            <BellRing size={16} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            Day-3 Email Alert Engine (MailKit SMTP)
          </h2>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              type="email"
              placeholder="Optional recipient override..."
              value={testEmailAddr}
              onChange={(e) => setTestEmailAddr(e.target.value)}
              style={{ width: 220 }}
            />
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSendTestEmail}
              disabled={sendingTest}
            >
              <Mail size={14} style={{ marginRight: 6 }} />
              {sendingTest ? 'Sending...' : 'Send Test Email'}
            </button>
          </div>
        </div>

        <form onSubmit={handleCreateRule} className="form-grid" style={{ marginBottom: 16, alignItems: 'end' }}>
          <div className="form-field">
            <label htmlFor="rule-name">Rule Name</label>
            <input
              id="rule-name"
              type="text"
              value={ruleForm.ruleName}
              onChange={(e) => setRuleForm((p) => ({ ...p, ruleName: e.target.value }))}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="rule-ipo">Scope (Global or IPO)</label>
            <select
              id="rule-ipo"
              value={ruleForm.ipoMasterId}
              onChange={(e) => setRuleForm((p) => ({ ...p, ipoMasterId: e.target.value }))}
            >
              <option value="">All Closing IPOs (Global)</option>
              {ipos.map((ipo) => (
                <option key={ipo.id} value={ipo.id}>{ipo.symbol}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="rule-qib">Min QIB (x)</label>
            <input
              id="rule-qib"
              type="number"
              step="0.1"
              value={ruleForm.minQibMultiple}
              onChange={(e) => setRuleForm((p) => ({ ...p, minQibMultiple: e.target.value }))}
            />
          </div>
          <div className="form-field">
            <label htmlFor="rule-total">Min Total (x)</label>
            <input
              id="rule-total"
              type="number"
              step="0.1"
              value={ruleForm.minTotalMultiple}
              onChange={(e) => setRuleForm((p) => ({ ...p, minTotalMultiple: e.target.value }))}
            />
          </div>
          <div className="form-field">
            <label htmlFor="rule-gmp">Min GMP %</label>
            <input
              id="rule-gmp"
              type="number"
              step="0.5"
              value={ruleForm.minGmpPercent}
              onChange={(e) => setRuleForm((p) => ({ ...p, minGmpPercent: e.target.value }))}
            />
          </div>
          <div>
            <button type="submit" className="btn btn-primary">
              <Plus size={14} style={{ marginRight: 4 }} /> Add Rule
            </button>
          </div>
        </form>

        {rules.length > 0 && (
          <div className="table-wrap" style={{ marginBottom: 16 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Rule</th>
                  <th>Scope</th>
                  <th>Thresholds (QIB / Total / GMP%)</th>
                  <th>IST Window</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rules.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 600 }}>{r.ruleName}</td>
                    <td><span className="badge badge-neutral">{r.ipoSymbol}</span></td>
                    <td className="mono">{r.minQibMultiple}x / {r.minTotalMultiple}x / {r.minGmpPercent}%</td>
                    <td className="mono">{r.triggerWindowStartIst} - {r.triggerWindowEndIst}</td>
                    <td>
                      <button
                        type="button"
                        className={`badge ${r.isEnabled ? 'badge-green' : 'badge-neutral'}`}
                        style={{ cursor: 'pointer', border: 'none' }}
                        onClick={() => handleToggleRule(r)}
                      >
                        {r.isEnabled ? 'Enabled' : 'Paused'}
                      </button>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => handleDeleteRule(r.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h3 style={{ fontSize: '0.9rem', marginBottom: 8, color: 'var(--text-secondary)' }}>
          Recent Deduplicated Alert Logs
        </h3>
        {logs.length === 0 ? (
          <div className="empty-state" style={{ padding: 16 }}>
            No Day-3 alerts triggered yet. Alerts fire at most once per IPO per IST day during the trigger window.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date (IST)</th>
                  <th>IPO</th>
                  <th>Rule</th>
                  <th>Status</th>
                  <th>Recipients</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="mono">{l.alertDateIst}</td>
                    <td>{l.companyName} ({l.ipoSymbol})</td>
                    <td>{l.ruleName}</td>
                    <td>
                      <span className={`badge ${l.deliveryStatus === 'Sent' ? 'badge-green' : 'badge-red'}`}>
                        {l.deliveryStatus}
                      </span>
                    </td>
                    <td>{l.recipientSummary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
