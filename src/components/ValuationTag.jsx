export default function ValuationTag({ verdict }) {
  const normalized = verdict || 'Unrated';

  let cls = 'badge-neutral';
  if (normalized === 'Undervalued' || normalized === 'Attractive') {
    cls = 'badge-green';
  } else if (normalized === 'Fairly Priced' || normalized === 'Fair') {
    cls = 'badge-blue';
  } else if (normalized === 'Aggressively Priced' || normalized === 'Expensive') {
    cls = 'badge-red';
  }

  return <span className={`badge ${cls}`}>{normalized}</span>;
}
