import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RefreshCw, TrendingUp } from 'lucide-react';
import AllotmentBadge from '../components/AllotmentBadge';
import SubscriptionBar from '../components/SubscriptionBar';
import ValuationTag from '../components/ValuationTag';
import { useIpoLiveStream } from '../hooks/useIpoLiveStream';
import { fetchActiveIpos, fetchSyncHealth, syncLiveIpos } from '../services/ipoService';
import {
  formatCurrencyInr,
  formatMultiple,
  formatPercent,
  formatTimestampIst,
} from '../utils/formatters';

const CACHE_TTL_MS = 60_000;
let cachedActiveIpos = null;
let cachedSyncWarning = null;
let lastLoadedAt = 0;

export default function CommandCenterPage() {
  const [ipos, setIpos] = useState(() => cachedActiveIpos ?? []);
  const [loading, setLoading] = useState(() => !cachedActiveIpos);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState(null);
  const [syncWarning, setSyncWarning] = useState(() => cachedSyncWarning);
  const [error, setError] = useState(null);

  const loadActive = useCallback(async () => {
    try {
      setError(null);
      const [data, health] = await Promise.all([
        fetchActiveIpos(),
        fetchSyncHealth().catch(() => null),
      ]);
      cachedActiveIpos = data;
      cachedSyncWarning = health?.syncWarning || null;
      lastLoadedAt = Date.now();
      setIpos(data);
      setSyncWarning(cachedSyncWarning);
    } catch (err) {
      setError(err.message || 'Failed to load active IPOs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!cachedActiveIpos || Date.now() - lastLoadedAt > CACHE_TTL_MS) {
      loadActive();
    }
  }, [loadActive]);

  useIpoLiveStream({
    onSubscriptionUpdated: () => {
      loadActive();
    },
    onSyncHealthChanged: (health) => {
      cachedSyncWarning = health?.syncWarning || null;
      setSyncWarning(cachedSyncWarning);
    },
    onFallbackPoll: loadActive,
    fallbackIntervalMs: 60000,
  });

  const handleSyncLive = async () => {
    try {
      setSyncing(true);
      setSyncNotice(null);
      const res = await syncLiveIpos();
      setSyncNotice(res.message);
      await loadActive();
    } catch (err) {
      setSyncNotice(`Sync failed: ${err.message}`);
    } finally {
      setSyncing(false);
    }
  };

  const latestSync = ipos.reduce((latest, item) => {
    if (!item.lastSyncedAt) return latest;
    return !latest || new Date(item.lastSyncedAt) > new Date(latest) ? item.lastSyncedAt : latest;
  }, null);

  return (
    <section>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: 16,
          flexWrap: 'wrap',
          marginBottom: 22,
        }}
      >
        <div>
          <h1 style={{ margin: '0 0 6px', fontSize: '1.65rem', letterSpacing: '-0.02em' }}>
            Live IPO Command Center
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Live NSE subscription multiples, allotment odds, and GMP signals.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Last Synced: <strong style={{ color: 'var(--text-secondary)' }}>{formatTimestampIst(latestSync)}</strong>
          </span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSyncLive}
            disabled={syncing}
          >
            <RefreshCw size={15} className={syncing ? 'spin' : ''} />
            {syncing ? 'Syncing NSE...' : 'Sync Live'}
          </button>
        </div>
      </div>

      {/* SyncWarning banner hidden */}

      {syncNotice && (
        <div className="card" style={{ marginBottom: 18, padding: '12px 16px', borderColor: 'var(--accent-primary)' }}>
          <span style={{ fontSize: '0.88rem', color: 'var(--accent-primary)' }}>{syncNotice}</span>
        </div>
      )}

      {error && (
        <div className="card" style={{ marginBottom: 18, borderColor: 'var(--status-red)' }}>
          <strong style={{ color: 'var(--status-red)' }}>API Error:</strong> {error}
        </div>
      )}

      {loading ? (
        <div className="card">Loading live IPO dashboard...</div>
      ) : ipos.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <p style={{ margin: '0 0 12px', color: 'var(--text-secondary)' }}>
            No currently OPEN IPOs found in the database.
          </p>
          <button type="button" className="btn btn-primary" onClick={handleSyncLive} disabled={syncing}>
            Fetch Live NSE Issues
          </button>
        </div>
      ) : (
        <div className="grid-2">
          {ipos.map((ipo) => (
            <article key={ipo.id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                    <span className="badge badge-blue">{ipo.issueType}</span>
                    <span className="badge badge-neutral">{ipo.exchange}</span>
                    <ValuationTag verdict={ipo.valuationVerdict} />
                    {typeof ipo.ipoPulseScore === 'number' && (
                      <span
                        className={`badge ${
                          ipo.ipoPulseScore >= 75
                            ? 'badge-green'
                            : ipo.ipoPulseScore >= 55
                              ? 'badge-blue'
                              : ipo.ipoPulseScore >= 35
                                ? 'badge-neutral'
                                : 'badge-red'
                        }`}
                        title={`IpoPulse Score: ${ipo.ipoPulseScore}/100`}
                      >
                        Score {ipo.ipoPulseScore} · {ipo.signal}
                      </span>
                    )}
                  </div>
                  <h2 style={{ margin: '6px 0 2px', fontSize: '1.18rem' }}>{ipo.CompanyName || ipo.companyName}</h2>
                  <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {ipo.symbol} · Closes {ipo.closeDate}
                  </span>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Total Sub</div>
                  <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--accent-primary)' }}>
                    {formatMultiple(ipo.totalTimes)}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: '0.84rem', color: 'var(--text-secondary)', padding: '10px 12px', background: 'var(--bg-canvas)', borderRadius: 'var(--radius-sm)' }}>
                <div>
                  Band: <strong className="mono" style={{ color: 'var(--text-primary)' }}>
                    {formatCurrencyInr(ipo.priceBandMin)}–{formatCurrencyInr(ipo.priceBandMax)}
                  </strong>
                </div>
                <div>
                  Issue: <strong className="mono" style={{ color: 'var(--text-primary)' }}>₹{ipo.issueSizeCr} Cr</strong>
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <TrendingUp size={14} color="var(--status-green)" />
                  GMP: <strong className="mono" style={{ color: ipo.gmpAmount >= 0 ? 'var(--status-green)' : 'var(--status-red)' }}>
                    {formatCurrencyInr(ipo.gmpAmount)} ({formatPercent(ipo.estimatedGainPct)})
                  </strong>
                </div>
              </div>

              <div>
                <SubscriptionBar label="QIB" times={ipo.qibTimes} color="#818cf8" maxScale={Math.max(10, ipo.totalTimes)} />
                <SubscriptionBar label="NII / HNI" times={ipo.niiTimes} color="#f59e0b" maxScale={Math.max(10, ipo.totalTimes)} />
                <SubscriptionBar label="Retail (RII)" times={ipo.retailTimes} color="#10b981" maxScale={Math.max(10, ipo.totalTimes)} />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 'auto', paddingTop: 6 }}>
                <AllotmentBadge odds={ipo.retailAllotmentOdds} categoryLabel="Retail Odds" />
                <Link to={`/ipo/${ipo.id}`} className="btn">
                  Deep-Dive Analysis <ArrowRight size={15} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
