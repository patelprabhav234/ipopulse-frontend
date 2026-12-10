function getProvisionalSuffix(openDate, closeDate) {
  if (!closeDate) return '';
  const now = new Date();
  // Convert current time to IST (UTC+5:30)
  const istNow = new Date(now.getTime() + (330 + now.getTimezoneOffset()) * 60000);
  const closeParts = String(closeDate).slice(0, 10).split('-').map(Number);
  if (closeParts.length !== 3) return '';
  const closeCutoffIst = new Date(closeParts[0], closeParts[1] - 1, closeParts[2], 15, 0, 0);
  if (istNow >= closeCutoffIst) return '';

  let dayNum = 1;
  if (openDate) {
    const openParts = String(openDate).slice(0, 10).split('-').map(Number);
    if (openParts.length === 3) {
      const openStart = new Date(openParts[0], openParts[1] - 1, openParts[2], 0, 0, 0);
      const diffDays = Math.floor((istNow - openStart) / (1000 * 60 * 60 * 24)) + 1;
      if (diffDays >= 1) dayNum = diffDays;
    }
  }
  return ` · Provisional (Day ${dayNum})`;
}

export default function AllotmentBadge({ odds, categoryLabel = 'Retail', openDate, closeDate }) {
  if (!odds) {
    return null;
  }

  const isFirm = odds.subscriptionTimes <= 1.0;
  const badgeClass = isFirm
    ? 'badge-green'
    : odds.probabilityPct >= 25
      ? 'badge-blue'
      : odds.probabilityPct >= 10
        ? 'badge-amber'
        : 'badge-red';

  const provisionalSuffix = isFirm ? getProvisionalSuffix(openDate, closeDate) : '';

  return (
    <span className={`badge ${badgeClass}`} title={`${categoryLabel} subscription: ${odds.subscriptionTimes}x`}>
      {categoryLabel}: {odds.label}{provisionalSuffix}
    </span>
  );
}
