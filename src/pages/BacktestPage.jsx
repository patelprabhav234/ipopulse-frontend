import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, CheckCircle2, Target, Trash2, XCircle } from 'lucide-react';
import {
  deleteListingOutcome,
  fetchActiveIpos,
  fetchBacktestSummary,
  fetchClosedIpos,
  recordListingOutcome,
} from '../services/ipoService';

const CACHE_TTL_MS = 60_000;
let cachedSummary = null;
let cachedIpos = null;
let lastLoadedAt = 0;

export default function BacktestPage() {
  const [summary, setSummary] = useState(() => cachedSummary);
  const [ipos, setIpos] = useState(() => cachedIpos ?? []);
  const [loading, setLoading] = useState(() => !cachedSummary || !cachedIpos);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [form, setForm] = useState(() => ({
    ipoMasterId: cachedIpos?.[0]?.id ?? '',
    issuePrice: String(cachedIpos?.[0]?.priceBandMax || ''),
    day3ClosingGmp: '',
    actualListingPrice: '',
  }));

  const loadData = useCallback(async () => {
    try {
      setError('');
      const [bt, closed, active] = await Promise.all([
        fetchBacktestSummary(),
        fetchClosedIpos(),
        fetchActiveIpos(),
      ]);
      const merged = [...closed, ...active];
      cachedSummary = bt;
      cachedIpos = merged;
      lastLoadedAt = Date.now();
      setSummary(bt);
      setIpos(merged);
      if (merged.length > 0 && !form.ipoMasterId) {
        setForm((prev) => ({
          ...prev,
          ipoMasterId: merged[0].id,
          issuePrice: String(merged[0].priceBandMax || ''),
        }));
      }
    } catch (err) {
      setError(err.message || 'Failed to load backtester data.');
    } finally {
      setLoading(false);
    }
  }, [form.ipoMasterId]);

  useEffect(() => {
    if (!cachedSummary || !cachedIpos || Date.now() - lastLoadedAt > CACHE_TTL_MS) {
      loadData();
    }
  }, [loadData]);

  async function handleRecordOutcome(e) {
    e.preventDefault();
    if (!form.ipoMasterId) return;
    setSubmitting(true);
    setError('');
    try {
      await recordListingOutcome(form.ipoMasterId, {
        issuePrice: form.issuePrice ? Number(form.issuePrice) : null,
        day3ClosingGmp: Number(form.day3ClosingGmp || 0),
        actualListingPrice: Number(form.actualListingPrice),
      });
      await loadData();
      setForm((prev) => ({ ...prev, day3ClosingGmp: '', actualListingPrice: '' }));
    } catch (err) {
      setError(err.message || 'Failed to record listing outcome.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">GMP vs. Listing Backtester</h1>
          <p className="page-subtitle">
            Measure Day-3 GMP prediction accuracy, direction hit rate, and listing gain spread across listed IPOs.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="stats-grid" style={{ marginBottom: 20 }}>
        <div className="stat-card">
          <div className="stat-label">Direction Hit Rate</div>
          <div className="stat-value" style={{ color: 'var(--status-green)' }}>
            {summary ? `${summary.hitRatePct}%` : '--'}
          </div>
          <div className="stat-sub">
            {summary ? `${summary.hitCount} of ${summary.totalTracked} IPOs matched` : 'Loading'}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Mean Absolute Error</div>
          <div className="stat-value" style={{ color: 'var(--accent-primary)' }}>
            {summary ? `${summary.meanAbsErrorPct}%` : '--'}
          </div>
          <div className="stat-sub">Avg |Actual Gain % - Predicted Gain %|</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Avg Predicted Gain</div>
          <div className="stat-value">
            {summary ? `${summary.avgPredictedGainPct >= 0 ? '+' : ''}${summary.avgPredictedGainPct}%` : '--'}
          </div>
          <div className="stat-sub">Based on Day-3 closing GMP</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Avg Actual Listing Gain</div>
          <div className="stat-value" style={{ color: 'var(--status-amber)' }}>
            {summary ? `${summary.avgActualGainPct >= 0 ? '+' : ''}${summary.avgActualGainPct}%` : '--'}
          </div>
          <div className="stat-sub">Actual exchange listing open</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <h2 className="card-title">
            <Target size={16} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            Record Actual Listing Outcome
          </h2>
        </div>
        <form onSubmit={handleRecordOutcome} className="form-grid" style={{ alignItems: 'end' }}>
          <div className="form-field">
            <label htmlFor="bt-ipo">IPO</label>
            <select
              id="bt-ipo"
              value={form.ipoMasterId}
              onChange={(e) => {
                const selected = ipos.find((x) => x.id === e.target.value);
                setForm((prev) => ({
                  ...prev,
                  ipoMasterId: e.target.value,
                  issuePrice: selected ? String(selected.priceBandMax || '') : prev.issuePrice,
                }));
              }}
            >
              {ipos.map((ipo) => (
                <option key={ipo.id} value={ipo.id}>
                  {ipo.companyName} ({ipo.symbol}) [{ipo.status}]
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="bt-issue">Issue Price (&#8377;)</label>
            <input
              id="bt-issue"
              type="number"
              step="0.01"
              value={form.issuePrice}
              onChange={(e) => setForm((p) => ({ ...p, issuePrice: e.target.value }))}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="bt-gmp">Day-3 Closing GMP (&#8377;)</label>
            <input
              id="bt-gmp"
              type="number"
              step="0.01"
              value={form.day3ClosingGmp}
              onChange={(e) => setForm((p) => ({ ...p, day3ClosingGmp: e.target.value }))}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="bt-actual">Actual Listing Price (&#8377;)</label>
            <input
              id="bt-actual"
              type="number"
              step="0.01"
              value={form.actualListingPrice}
              onChange={(e) => setForm((p) => ({ ...p, actualListingPrice: e.target.value }))}
              required
            />
          </div>
          <div>
            <button type="submit" className="btn btn-primary" disabled={submitting || !form.ipoMasterId}>
              {submitting ? 'Saving...' : 'Save Outcome'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <BarChart3 size={16} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            Historical Backtest Ledger
          </h2>
        </div>

        {loading ? (
          <div className="loading-state">Loading backtest history...</div>
        ) : !summary?.outcomes?.length ? (
          <div className="empty-state">No listing outcomes recorded yet.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Listing Date</th>
                  <th>Issue Price</th>
                  <th>Day-3 GMP</th>
                  <th>Est. Listing</th>
                  <th>Actual Listing</th>
                  <th>Predicted %</th>
                  <th>Actual %</th>
                  <th>Error %</th>
                  <th>Hit</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {summary.outcomes.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <Link to={`/ipo/${row.ipoMasterId}`} style={{ fontWeight: 600 }}>
                        {row.companyName}
                      </Link>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {row.symbol} &bull; {row.issueType}
                      </div>
                    </td>
                    <td>
                      {row.listingDate
                        ? new Date(row.listingDate).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '—'}
                    </td>
                    <td className="mono">&#8377;{row.issuePrice}</td>
                    <td className="mono">&#8377;{row.day3ClosingGmp}</td>
                    <td className="mono">&#8377;{row.estimatedListingPrice}</td>
                    <td className="mono" style={{ fontWeight: 600 }}>&#8377;{row.actualListingPrice}</td>
                    <td className="mono">{row.predictedGainPct >= 0 ? '+' : ''}{row.predictedGainPct}%</td>
                    <td className="mono" style={{ color: row.actualGainPct >= 0 ? 'var(--status-green)' : 'var(--status-red)' }}>
                      {row.actualGainPct >= 0 ? '+' : ''}{row.actualGainPct}%
                    </td>
                    <td className="mono">{row.predictionErrorPct}%</td>
                    <td>
                      {row.directionHit ? (
                        <span className="badge badge-green">
                          <CheckCircle2 size={12} style={{ marginRight: 4 }} /> Hit
                        </span>
                      ) : (
                        <span className="badge badge-red">
                          <XCircle size={12} style={{ marginRight: 4 }} /> Miss
                        </span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '4px 8px', color: 'var(--status-red)' }}
                        disabled={deletingId === row.ipoMasterId}
                        onClick={async () => {
                          try {
                            setDeletingId(row.ipoMasterId);
                            setError('');
                            await deleteListingOutcome(row.ipoMasterId);
                            await loadData();
                          } catch (err) {
                            setError(err.message || 'Failed to delete listing outcome.');
                          } finally {
                            setDeletingId(null);
                          }
                        }}
                        title="Remove backtest outcome"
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
    </div>
  );
}
