export default function GmpVsQibChart({ gmpHistory = [] }) {
  if (!gmpHistory || gmpHistory.length === 0) {
    return (
      <div className="empty-state" style={{ padding: '24px 12px' }}>
        No GMP time-series snapshots recorded yet. Update GMP in Evaluate Metrics or run Sync Live to track GMP % vs. QIB demand.
      </div>
    );
  }

  const width = 640;
  const height = 220;
  const padL = 48;
  const padR = 48;
  const padT = 20;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxGmp = Math.max(10, ...gmpHistory.map((p) => Number(p.gmpPercent || 0)));
  const maxQib = Math.max(2, ...gmpHistory.map((p) => Number(p.qibTimesAtCapture || 0)));

  const xFor = (idx) => {
    if (gmpHistory.length === 1) return padL + plotW / 2;
    return padL + (idx / (gmpHistory.length - 1)) * plotW;
  };

  const yGmp = (val) => padT + plotH - (Math.max(0, Number(val || 0)) / maxGmp) * plotH;
  const yQib = (val) => padT + plotH - (Math.max(0, Number(val || 0)) / maxQib) * plotH;

  const gmpPoints = gmpHistory.map((p, i) => `${xFor(i)},${yGmp(p.gmpPercent)}`).join(' ');
  const qibPoints = gmpHistory.map((p, i) => `${xFor(i)},${yQib(p.qibTimesAtCapture)}`).join(' ');

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <div style={{ display: 'flex', gap: 16, marginBottom: 8, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 12, height: 3, background: 'var(--status-green)', display: 'inline-block' }} />
          GMP % (Left Axis)
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 12, height: 3, background: 'var(--accent-primary)', display: 'inline-block' }} />
          QIB Subscription x (Right Axis)
        </span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {[0, 0.5, 1].map((frac) => {
          const y = padT + plotH * (1 - frac);
          return (
            <g key={frac}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="var(--border-subtle)" strokeDasharray="3 3" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fill="var(--status-green)" fontSize="10">
                {(maxGmp * frac).toFixed(0)}%
              </text>
              <text x={width - padR + 8} y={y + 4} textAnchor="start" fill="var(--accent-primary)" fontSize="10">
                {(maxQib * frac).toFixed(1)}x
              </text>
            </g>
          );
        })}

        {gmpHistory.length > 1 && (
          <>
            <polyline fill="none" stroke="var(--status-green)" strokeWidth="2.5" points={gmpPoints} />
            <polyline fill="none" stroke="var(--accent-primary)" strokeWidth="2.5" strokeDasharray="5 3" points={qibPoints} />
          </>
        )}

        {gmpHistory.map((pt, i) => {
          const cx = xFor(i);
          const cyG = yGmp(pt.gmpPercent);
          const cyQ = yQib(pt.qibTimesAtCapture);
          const showLabel =
            gmpHistory.length <= 6 ||
            i === 0 ||
            i === gmpHistory.length - 1 ||
            i % Math.ceil(gmpHistory.length / 5) === 0;
          const label = new Intl.DateTimeFormat('en-IN', {
            timeZone: 'Asia/Kolkata',
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          })
            .format(new Date(pt.capturedAt))
            .replace(',', '');
          return (
            <g key={`${pt.capturedAt}-${i}`}>
              <circle cx={cx} cy={cyG} r="4" fill="var(--status-green)" />
              <circle cx={cx} cy={cyQ} r="4" fill="var(--accent-primary)" />
              {showLabel && (
                <text x={cx} y={height - 10} textAnchor="middle" fill="var(--text-muted)" fontSize="10">
                  {label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
