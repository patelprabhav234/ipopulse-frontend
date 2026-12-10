import { useCallback, useEffect, useState } from 'react';
import { BellRing, Mail, Plus, Trash2 } from 'lucide-react';
import {
  createAlertRule,
  deleteAlertRule,
  fetchActiveIpos,
  fetchAlertLogs,
  fetchAlertRules,
  fetchClosedIpos,
  sendTestAlertEmail,
  updateAlertRule,
} from '../services/ipoService';

function formatInr(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

const CACHE_TTL_MS = 60_000;
let cachedIpos = null;
let cachedRules = null;
let cachedLogs = null;
let lastLoadedAt = 0;

export default function OperationsPage() {
  const [ipos, setIpos] = useState(() => cachedIpos ?? []);
  const [rules, setRules] = useState(() => cachedRules ?? []);
  const [logs, setLogs] = useState(() => cachedLogs ?? []);
  const [loading, setLoading] = useState(() => !cachedIpos || !cachedRules || !cachedLogs);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [testEmailAddr, setTestEmailAddr] = useState('');
  const [sendingTest, setSendingTest] = useState(false);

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
      const [active, closed, alertRules, alertLogs] = await Promise.all([
        fetchActiveIpos(),
        fetchClosedIpos(),
        fetchAlertRules(),
        fetchAlertLogs(),
      ]);
      const allIpos = [...active, ...closed];
      cachedIpos = allIpos;
      cachedRules = alertRules;
      cachedLogs = alertLogs;
      lastLoadedAt = Date.now();
      setIpos(allIpos);
      setRules(alertRules);
      setLogs(alertLogs);
    } catch (err) {
      setError(err.message || 'Failed to load alerts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!cachedIpos || !cachedRules || !cachedLogs || Date.now() - lastLoadedAt > CACHE_TTL_MS) {
      loadAll();
    }
  }, [loadAll]);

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
          <h1 className="page-title">Day-3 Alerts</h1>
          <p className="page-subtitle">
            Automated MailKit alerts for high-conviction IPOs.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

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
