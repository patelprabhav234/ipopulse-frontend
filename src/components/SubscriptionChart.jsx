import { useState } from 'react';
import { formatMultiple, formatTimestampIst } from '../utils/formatters';

const SERIES = [
  { key: 'qibTimes', label: 'QIB', color: '#818cf8' },
  { key: 'niiTimes', label: 'NII / HNI', color: '#f59e0b' },
  { key: 'retailTimes', label: 'Retail', color: '#10b981' },
  { key: 'totalTimes', label: 'Total', color: '#38bdf8' },
];

function formatAxisTimeIst(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export default function SubscriptionChart({ history: rawHistory }) {
  const [hoverIdx, setHoverIdx] = useState(null);

  const firstNonZeroIdx = (rawHistory || []).findIndex((pt) =>
    SERIES.some((s) => Number(pt[s.key] || 0) > 0)
  );
  const history =
    rawHistory && rawHistory.length > 0
      ? firstNonZeroIdx > 0
        ? rawHistory.slice(firstNonZeroIdx)
        : rawHistory
      : [];

  if (history.length === 0) {
    return (
      <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-secondary)' }}>
        No subscription snapshots recorded yet. Trigger &ldquo;Sync Live&rdquo; during market hours to plot demand curves.
      </div>
    );
  }

  const width = 720;
  const height = 264;
  const pad = { top: 20, right: 32, bottom: 42, left: 52 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal = Math.max(
    1,
    ...history.flatMap((pt) => SERIES.map((s) => Number(pt[s.key] || 0)))
  );

  const getX = (idx) => {
    if (history.length === 1) return pad.left + plotW / 2;
    return pad.left + (idx / (history.length - 1)) * plotW;
  };

  const getY = (val) => pad.top + plotH - (Number(val || 0) / maxVal) * plotH;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    value: maxVal * t,
    y: getY(maxVal * t),
  }));

  const activePoint = hoverIdx !== null ? history[hoverIdx] : history[history.length - 1];

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginBottom: 12, alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          {SERIES.map((s) => (
            <span key={s.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: s.color }} />
              {s.label}: <strong className="mono" style={{ color: 'var(--text-primary)' }}>{formatMultiple(activePoint[s.key])}</strong>
            </span>
          ))}
        </div>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          {formatTimestampIst(activePoint.capturedAt)}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label="Subscription progression chart"
      >
        {yTicks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={tick.y}
              y2={tick.y}
              stroke="rgba(148, 163, 184, 0.14)"
              strokeDasharray="3 3"
            />
            <text
              x={pad.left - 8}
              y={tick.y + 4}
              textAnchor="end"
              fill="#64748b"
              fontSize="11"
              fontFamily="var(--font-mono)"
            >
              {tick.value.toFixed(1)}x
            </text>
          </g>
        ))}

        {SERIES.map((s) => {
          const pts = history.map((pt, idx) => `${getX(idx)},${getY(pt[s.key])}`).join(' ');
          return (
            <polyline
              key={s.key}
              fill="none"
              stroke={s.color}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={pts}
            />
          );
        })}

        {history.map((pt, idx) => {
          const x = getX(idx);
          return (
            <g key={pt.capturedAt + idx}>
              {SERIES.map((s) => (
                <circle
                  key={s.key}
                  cx={x}
                  cy={getY(pt[s.key])}
                  r={hoverIdx === idx ? 5 : 3.5}
                  fill={s.color}
                  stroke="#0b0f17"
                  strokeWidth="1.5"
                />
              ))}
              <rect
                x={x - 18}
                y={pad.top}
                width={36}
                height={plotH}
                fill="transparent"
                style={{ cursor: 'crosshair' }}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
              />
              <text
                x={x}
                y={height - 10}
                textAnchor="middle"
                fill="#64748b"
                fontSize="10"
              >
                {formatAxisTimeIst(pt.capturedAt) || `T${idx + 1}`}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
