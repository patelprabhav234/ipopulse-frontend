export function formatCurrencyInr(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  return `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function formatMultiple(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '0.00x';
  }
  return `${Number(value).toFixed(2)}x`;
}

export function formatPercent(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  const num = Number(value);
  const sign = num > 0 ? '+' : '';
  return `${sign}${num.toFixed(2)}%`;
}

export function formatTimestampIst(isoString) {
  if (!isoString) {
    return 'Not synced yet';
  }
  try {
    return new Date(isoString).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }) + ' IST';
  } catch {
    return isoString;
  }
}

export function isIndianMarketHoursNow() {
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    if (map.weekday === 'Sat' || map.weekday === 'Sun') {
      return false;
    }
    const totalMins = Number(map.hour) * 60 + Number(map.minute);
    return totalMins >= 9 * 60 + 45 && totalMins <= 17 * 60 + 15;
  } catch {
    return false;
  }
}
