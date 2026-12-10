import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, ExternalLink, FileText, Sparkles } from 'lucide-react';
import AllotmentBadge from '../components/AllotmentBadge';
import GmpVsQibChart from '../components/GmpVsQibChart';
import SubscriptionChart from '../components/SubscriptionChart';
import ValuationTag from '../components/ValuationTag';
import { useIpoLiveStream } from '../hooks/useIpoLiveStream';
import { analyzeIpoRhp, fetchIpoDetails, simulateAllotment } from '../services/ipoService';
import {
  formatCurrencyInr,
  formatMultiple,
  formatPercent,
  formatTimestampIst,
} from '../utils/formatters';

const CACHE_TTL_MS = 60_000;
const detailsCache = new Map();

export default function IpoDetailsPage() {
  const { id } = useParams();
  const cachedEntry = detailsCache.get(id);
  const [details, setDetails] = useState(cachedEntry?.data ?? null);
  const [loading, setLoading] = useState(!cachedEntry?.data);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [rhpUrlInput, setRhpUrlInput] = useState('');
  const [rhpFile, setRhpFile] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiError, setAiError] = useState(null);
  const [panCount, setPanCount] = useState(1);
  const [simulatedOdds, setSimulatedOdds] = useState(null);

  const computeMultiPanOdds = (baseOdds, pans) => {
    if (!baseOdds) return null;
    const s = Number(baseOdds.subscriptionTimes || 0);
    if (s <= 1) {
      return { ...baseOdds, probabilityPct: 100, label: '100% Firm Allotment' };
    }
    const prob = (1 - Math.pow(1 - 1 / s, pans)) * 100;
    const rounded = Math.round(prob * 10) / 10;
    return {
      ...baseOdds,
      probabilityPct: rounded,
      label: `~${rounded}% (${pans} PAN${pans > 1 ? 's' : ''})`,
    };
  };

  const handlePanChange = (newPans) => {
    const clamped = Math.max(1, Math.min(10, Number(newPans) || 1));
    setPanCount(clamped);
    if (clamped === 1) {
      setSimulatedOdds(null);
      return;
    }
    setSimulatedOdds({
      retail: computeMultiPanOdds(details?.retailAllotmentOdds, clamped),
      snii: computeMultiPanOdds(details?.sniiAllotmentOdds, clamped),
      bnii: computeMultiPanOdds(details?.bniiAllotmentOdds, clamped),
    });
  };

  const loadDetails = useCallback(async () => {
    try {
      setError(null);
      const data = await fetchIpoDetails(id);
      detailsCache.set(id, { data, loadedAt: Date.now() });
      setDetails(data);
    } catch (err) {
      setError(err.message || 'Failed to load IPO details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const entry = detailsCache.get(id);
    if (entry?.data) {
      setDetails(entry.data);
      setLoading(false);
      if (Date.now() - entry.loadedAt < CACHE_TTL_MS) {
        return;
      }
    } else {
      setDetails(null);
      setLoading(true);
    }
    loadDetails();
  }, [id, loadDetails]);

  useIpoLiveStream({
    ipoId: id,
    onSubscriptionUpdated: (payload) => {
      if (!payload?.ipoIds || payload.ipoIds.includes(id)) {
        loadDetails();
      }
    },
    onFallbackPoll: loadDetails,
    fallbackIntervalMs: 60000,
  });

  const handleAnalyzeRhp = async (e) => {
    e.preventDefault();
    try {
      setAnalyzing(true);
      setAiError(null);
      await analyzeIpoRhp(id, {
        file: rhpFile,
        rhpUrl: rhpUrlInput.trim() || details?.rhpUrl || details?.drhpUrl || '',
      });
      setRhpFile(null);
      await loadDetails();
    } catch (err) {
      setAiError(err.message || 'AI RHP analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) {
    return <div className="card">Loading IPO evaluation...</div>;
  }

  if (error || !details) {
    return (
      <div className="card">
        <p style={{ color: 'var(--status-red)' }}>{error || 'IPO not found.'}</p>
        <Link to="/" className="btn">Back to Command Center</Link>
      </div>
    );
  }

  const evalData = details.evaluation || {};

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <Link to="/" className="btn">
          <ArrowLeft size={15} /> Back to Dashboard
        </Link>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {details.rhpUrl && (
            <a href={details.rhpUrl} target="_blank" rel="noreferrer" className="btn">
              RHP <ExternalLink size={14} />
            </a>
          )}
        </div>
      </div>

      {/* Header Summary Card */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
              <span className="badge badge-blue">{details.issueType}</span>
              <span className="badge badge-neutral">{details.exchange}</span>
              <span className="badge badge-neutral">{details.status}</span>
              <ValuationTag verdict={evalData.valuationVerdict} />
            </div>
            <h1 style={{ margin: '0 0 4px', fontSize: '1.6rem' }}>{details.companyName}</h1>
            <div className="mono" style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              {details.symbol} · Price Band {formatCurrencyInr(details.priceBandMin)}–{formatCurrencyInr(details.priceBandMax)} · Lot {details.lotSize} · Issue ₹{details.issueSizeCr} Cr
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Est. Listing (Upper Cap + GMP)</div>
            <div className="mono" style={{ fontSize: '1.45rem', fontWeight: 700, color: 'var(--status-green)' }}>
              {formatCurrencyInr(evalData.estimatedListingPrice)}{' '}
              <span style={{ fontSize: '0.95rem' }}>({formatPercent(evalData.estimatedGainPct)})</span>
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              GMP: {formatCurrencyInr(evalData.gmpAmount)}
              {details.gmpTrend && details.gmpTrend !== 'Flat' ? ` (${details.gmpTrend} ${details.gmp24hChange > 0 ? '+' : ''}${details.gmp24hChange})` : ''}
              {' '}· Last Synced: {formatTimestampIst(details.lastSyncedAt)}
            </div>
            {typeof details.ipoPulseScore === 'number' && (
              <div style={{ marginTop: 6, display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                <span className={`badge ${details.ipoPulseScore >= 75 ? 'badge-green' : details.ipoPulseScore >= 55 ? 'badge-blue' : 'badge-neutral'}`}>
                  IpoPulse Score: {details.ipoPulseScore}/100 ({details.signal})
                </span>
              </div>
            )}
          </div>
        </div>

        <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <AllotmentBadge odds={simulatedOdds?.retail ?? details.retailAllotmentOdds} categoryLabel="Retail" openDate={details.openDate} closeDate={details.closeDate} />
            <AllotmentBadge odds={simulatedOdds?.snii ?? details.sniiAllotmentOdds} categoryLabel="sNII" openDate={details.openDate} closeDate={details.closeDate} />
            <AllotmentBadge odds={simulatedOdds?.bnii ?? details.bniiAllotmentOdds} categoryLabel="bNII" openDate={details.openDate} closeDate={details.closeDate} />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            <span>Family PANs: <strong>{panCount}</strong></span>
            <input
              type="range"
              min="1"
              max="10"
              value={panCount}
              onChange={(e) => handlePanChange(e.target.value)}
              style={{ width: 100, accentColor: 'var(--accent-primary)' }}
            />
          </label>
        </div>
      </div>

      {/* Tab Switcher */}
      <div style={{ display: 'flex', gap: 10 }}>
        <button
          type="button"
          className={`btn ${activeTab === 'overview' ? 'btn-primary' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          Overview &amp; Live Bids
        </button>
        <button
          type="button"
          className={`btn ${activeTab === 'ai' ? 'btn-primary' : ''}`}
          onClick={() => setActiveTab('ai')}
        >
          <Sparkles size={15} /> AI RHP Insights
        </button>
      </div>

      {activeTab === 'ai' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card">
            <h2 style={{ margin: '0 0 8px', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <FileText size={18} color="var(--accent-primary)" /> AI RHP / DRHP Document Analyzer
            </h2>
            <p style={{ margin: '0 0 16px', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              Upload an RHP/DRHP PDF or provide a direct PDF URL to extract Objects of the Issue, Financials, Risk Factors, and Peer Valuation using PdfPig + BYOK LLM.
            </p>

            <form onSubmit={handleAnalyzeRhp} className="form-grid" style={{ alignItems: 'end' }}>
              <div className="form-field">
                <label>RHP / DRHP PDF File</label>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => setRhpFile(e.target.files?.[0] || null)}
                />
              </div>
              <div className="form-field">
                <label>Or RHP PDF URL</label>
                <input
                  type="url"
                  placeholder={details.rhpUrl || 'https://.../rhp.pdf'}
                  value={rhpUrlInput}
                  onChange={(e) => setRhpUrlInput(e.target.value)}
                />
              </div>
              <div>
                <button type="submit" className="btn btn-primary" disabled={analyzing} style={{ width: '100%' }}>
                  <Sparkles size={15} />
                  {analyzing ? 'Analyzing RHP...' : 'Run AI RHP Analysis'}
                </button>
              </div>
            </form>

            {aiError && (
              <p style={{ marginTop: 12, marginBottom: 0, color: 'var(--status-red)', fontSize: '0.88rem' }}>
                {aiError}
              </p>
            )}
          </div>

          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem' }}>AI Financial Summary &amp; Valuation Verdict</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <ValuationTag verdict={evalData.valuationVerdict} />
                {evalData.aiEvaluatedAt && (
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Analyzed: {formatTimestampIst(evalData.aiEvaluatedAt)}
                  </span>
                )}
              </div>
            </div>
            <p style={{ margin: '0 0 10px', fontSize: '0.92rem', color: 'var(--text-primary)' }}>
              {evalData.financialSummary || 'Run AI RHP Analysis to generate a 3-year Revenue, EBITDA, and PAT CAGR summary.'}
            </p>
            {evalData.valuationReasoning && (
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                <strong>Reasoning:</strong> {evalData.valuationReasoning}
              </p>
            )}
          </div>

          <div className="grid-2">
            <div className="card">
              <h3 style={{ margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8, color: 'var(--status-green)', fontSize: '1rem' }}>
                <CheckCircle2 size={18} /> Key Strengths
              </h3>
              {(evalData.strengths || []).length === 0 ? (
                <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '0.88rem' }}>No strengths extracted yet.</p>
              ) : (
                <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.9rem' }}>
                  {evalData.strengths.map((item, idx) => <li key={idx}>{item}</li>)}
                </ul>
              )}
            </div>

            <div className="card">
              <h3 style={{ margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8, color: 'var(--status-red)', fontSize: '1rem' }}>
                <AlertTriangle size={18} /> Red Flags &amp; Risks
              </h3>
              {(evalData.redFlags || []).length === 0 ? (
                <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '0.88rem' }}>No red flags extracted yet.</p>
              ) : (
                <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.9rem' }}>
                  {evalData.redFlags.map((item, idx) => <li key={idx}>{item}</li>)}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Day-1 / Day-2 / Day-3 Progression Chart */}
      <div className="card">
        <h2 style={{ margin: '0 0 14px', fontSize: '1.1rem' }}>Subscription Progression (Day-1 / Day-2 / Day-3)</h2>
        <SubscriptionChart history={details.subscriptionHistory} />
      </div>

      {/* GMP % vs QIB Demand Curve */}
      <div className="card">
        <h2 style={{ margin: '0 0 14px', fontSize: '1.1rem' }}>GMP % vs. QIB Subscription Trend</h2>
        <GmpVsQibChart gmpHistory={details.gmpHistory} />
      </div>

      {/* NSE Category-Wise Bid Breakdown */}
      <div className="card">
        <h2 style={{ margin: '0 0 14px', fontSize: '1.1rem' }}>Category-Wise Bid Breakdown (NSE)</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>NSE</th>
                <th>Combined</th>
                <th>Total Shares Bid</th>
                <th>Shares Offered</th>
              </tr>
            </thead>
            <tbody>
              {(details.categoryBreakdown || []).map((row) => (
                <tr key={row.category} style={row.category === 'Total' ? { fontWeight: 700, background: 'rgba(56, 189, 248, 0.06)' } : undefined}>
                  <td>{row.category}</td>
                  <td className="mono">{formatMultiple(row.nseTimes)}</td>
                  <td className="mono" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
                    {formatMultiple(row.combinedTimes)}
                  </td>
                  <td className="mono">{Number(row.combinedBidQty || 0).toLocaleString('en-IN')}</td>
                  <td className="mono">{Number(row.combinedOfferedQty || 0).toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Financial Health & Valuation Ratios */}
      <div className="grid-2">
        <div className="card">
          <h2 style={{ margin: '0 0 14px', fontSize: '1.1rem' }}>3-Year Financial Health (₹ Cr)</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Metric</th>
                  <th>FY-1</th>
                  <th>FY-2</th>
                  <th>FY-3</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Revenue</td>
                  <td className="mono">{evalData.revenueFy1 ?? '—'}</td>
                  <td className="mono">{evalData.revenueFy2 ?? '—'}</td>
                  <td className="mono">{evalData.revenueFy3 ?? '—'}</td>
                </tr>
                <tr>
                  <td>PAT (Net Profit)</td>
                  <td className="mono">{evalData.patFy1 ?? '—'}</td>
                  <td className="mono">{evalData.patFy2 ?? '—'}</td>
                  <td className="mono">{evalData.patFy3 ?? '—'}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h2 style={{ margin: '0 0 14px', fontSize: '1.1rem' }}>Valuation &amp; Peer Comparison</h2>
          <div className="grid-3" style={{ gap: 12 }}>
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Issue P/E</div>
              <div className="mono" style={{ fontSize: '1.2rem', fontWeight: 700 }}>{evalData.peRatio ?? '—'}x</div>
            </div>
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Peer Avg P/E</div>
              <div className="mono" style={{ fontSize: '1.2rem', fontWeight: 700 }}>{evalData.peerAvgPe ?? '—'}x</div>
            </div>
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>EBITDA Margin</div>
              <div className="mono" style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                {evalData.ebitdaMarginPct != null ? `${evalData.ebitdaMarginPct}%` : '—'}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Debt / Equity</div>
              <div className="mono" style={{ fontSize: '1.2rem', fontWeight: 700 }}>{evalData.debtToEquity ?? '—'}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>RoNW</div>
              <div className="mono" style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                {evalData.roNwPct != null ? `${evalData.roNwPct}%` : '—'}
              </div>
            </div>
          </div>
          {evalData.analystNotes && (
            <p style={{ marginTop: 14, marginBottom: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              <strong>Notes:</strong> {evalData.analystNotes}
            </p>
          )}
        </div>
      </div>

      {/* Strengths & Red Flags */}
      <div className="grid-2">
        <div className="card">
          <h3 style={{ margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8, color: 'var(--status-green)', fontSize: '1rem' }}>
            <CheckCircle2 size={18} /> Key Strengths
          </h3>
          {(evalData.strengths || []).length === 0 ? (
            <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '0.88rem' }}>No strengths recorded yet.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.9rem' }}>
              {evalData.strengths.map((item, idx) => <li key={idx}>{item}</li>)}
            </ul>
          )}
        </div>

        <div className="card">
          <h3 style={{ margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8, color: 'var(--status-red)', fontSize: '1rem' }}>
            <AlertTriangle size={18} /> Risk Factors &amp; Red Flags
          </h3>
          {(evalData.redFlags || []).length === 0 ? (
            <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '0.88rem' }}>No red flags recorded yet.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.9rem' }}>
              {evalData.redFlags.map((item, idx) => <li key={idx}>{item}</li>)}
            </ul>
          )}
        </div>
      </div>
        </>
      )}
    </section>
  );
}
