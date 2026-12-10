import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ExternalLink } from 'lucide-react';
import ValuationTag from '../components/ValuationTag';
import { fetchClosedIpos, fetchUpcomingIpos } from '../services/ipoService';
import { formatCurrencyInr, formatMultiple, formatPercent } from '../utils/formatters';

const CACHE_TTL_MS = 60_000;
let cachedUpcoming = null;
let cachedClosed = null;
let lastLoadedAt = 0;

export default function TrackerPage() {
  const [upcoming, setUpcoming] = useState(() => cachedUpcoming ?? []);
  const [closed, setClosed] = useState(() => cachedClosed ?? []);
  const [loading, setLoading] = useState(() => !cachedUpcoming || !cachedClosed);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (cachedUpcoming && cachedClosed && Date.now() - lastLoadedAt <= CACHE_TTL_MS) {
      return;
    }
    let active = true;
    async function load() {
      try {
        const [upData, clData] = await Promise.all([fetchUpcomingIpos(), fetchClosedIpos()]);
        cachedUpcoming = upData;
        cachedClosed = clData;
        lastLoadedAt = Date.now();
        if (active) {
          setUpcoming(upData);
          setClosed(clData);
        }
      } catch (err) {
        if (active) setError(err.message || 'Failed to load tracker data.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  if (loading) {
    return <div className="card">Loading upcoming &amp; historical IPO tracker...</div>;
  }

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div>
        <h1 style={{ margin: '0 0 6px', fontSize: '1.65rem', letterSpacing: '-0.02em' }}>
          Upcoming Calendar &amp; Past Performance
        </h1>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
          Track upcoming issue dates and compare GMP-estimated listing gains against actual market debuts.
        </p>
      </div>

      {error && (
        <div className="card" style={{ borderColor: 'var(--status-red)' }}>
          <strong style={{ color: 'var(--status-red)' }}>Error:</strong> {error}
        </div>
      )}

      {/* Upcoming IPO Calendar */}
      <div className="card">
        <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Calendar size={18} color="var(--accent-primary)" /> Upcoming IPO Pipeline ({upcoming.length})
        </h2>
        {upcoming.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>No upcoming IPOs scheduled.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Type</th>
                  <th>Open – Close</th>
                  <th>Price Band</th>
                  <th>Issue Size</th>
                  <th>Est. GMP Gain</th>
                  <th>Valuation</th>
                  <th>Docs</th>
                </tr>
              </thead>
              <tbody>
                {upcoming.map((ipo) => (
                  <tr key={ipo.id}>
                    <td>
                      <Link to={`/ipo/${ipo.id}`} style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>
                        {ipo.companyName}
                      </Link>
                      <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{ipo.symbol}</div>
                    </td>
                    <td><span className="badge badge-neutral">{ipo.issueType}</span></td>
                    <td className="mono">{ipo.openDate} → {ipo.closeDate}</td>
                    <td className="mono">{formatCurrencyInr(ipo.priceBandMin)}–{formatCurrencyInr(ipo.priceBandMax)}</td>
                    <td className="mono">₹{ipo.issueSizeCr} Cr</td>
                    <td className="mono" style={{ color: ipo.estimatedGainPct >= 0 ? 'var(--status-green)' : 'var(--status-red)' }}>
                      {formatPercent(ipo.estimatedGainPct)}
                    </td>
                    <td><ValuationTag verdict={ipo.valuationVerdict} /></td>
                    <td>
                      {(ipo.rhpUrl || ipo.drhpUrl) ? (
                        <a href={ipo.rhpUrl || ipo.drhpUrl} target="_blank" rel="noreferrer" className="badge badge-blue">
                          DRHP/RHP <ExternalLink size={12} />
                        </a>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Closed & Listed Performance Tracker */}
      <div className="card">
        <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>
          Closed &amp; Listed Performance ({closed.length})
        </h2>
        {closed.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>No closed or listed IPOs recorded yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Status</th>
                  <th>Issue Cap</th>
                  <th>Total Sub</th>
                  <th>GMP Est. Gain</th>
                  <th>Listing Price</th>
                  <th>Actual Gain</th>
                </tr>
              </thead>
              <tbody>
                {closed.map((ipo) => (
                  <tr key={ipo.id}>
                    <td>
                      <Link to={`/ipo/${ipo.id}`} style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>
                        {ipo.companyName}
                      </Link>
                      <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Listed: {ipo.listingDate || 'Pending'}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${ipo.status === 'LISTED' ? 'badge-green' : 'badge-amber'}`}>
                        {ipo.status}
                      </span>
                    </td>
                    <td className="mono">{formatCurrencyInr(ipo.priceBandMax)}</td>
                    <td className="mono">{formatMultiple(ipo.totalTimes)}</td>
                    <td className="mono">{formatPercent(ipo.estimatedGainPct)}</td>
                    <td className="mono">{ipo.listingPrice ? formatCurrencyInr(ipo.listingPrice) : '—'}</td>
                    <td
                      className="mono"
                      style={{
                        fontWeight: 700,
                        color: ipo.actualGainPct == null
                          ? 'var(--text-muted)'
                          : ipo.actualGainPct >= 0
                            ? 'var(--status-green)'
                            : 'var(--status-red)',
                      }}
                    >
                      {formatPercent(ipo.actualGainPct)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
