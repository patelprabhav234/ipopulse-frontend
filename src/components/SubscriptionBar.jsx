import { formatMultiple } from '../utils/formatters';

export default function SubscriptionBar({ label, times, color = 'var(--accent-primary)', maxScale = 25 }) {
  const numeric = Number(times || 0);
  const pct = Math.min(100, Math.max(numeric > 0 ? 4 : 0, (numeric / maxScale) * 100));

  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
        <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>{label}</span>
        <span className="mono" style={{ fontWeight: 600 }}>{formatMultiple(numeric)}</span>
      </div>
      <div className="progress-track">
        <div
          className="progress-fill"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}
