export default function AllotmentBadge({ odds, categoryLabel = 'Retail' }) {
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

  return (
    <span className={`badge ${badgeClass}`} title={`${categoryLabel} subscription: ${odds.subscriptionTimes}x`}>
      {categoryLabel}: {odds.label}
    </span>
  );
}
