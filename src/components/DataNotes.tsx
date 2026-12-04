import { cleaningLog, laptops, unpricedLaptops } from '../data/normalize';

const suspicious = laptops.flatMap((l) => {
  const warning = l.flags.find((f) => f.level === 'warn');
  return warning ? [{ id: l.id, name: l.name, text: warning.text }] : [];
});

/** Tells the buyer what we changed in the seller's data and what we left out. */
export function DataNotes() {
  return (
    <details className="notes">
      <summary>About this data: what we fixed and how the ranking works</summary>

      <p>The {laptops.length} listings came from a seller export with mixed formats. Before ranking, we fixed:</p>
      <ul>
        {cleaningLog.map((c) => (
          <li key={c.note}>
            {c.note} <span className="muted">({c.count})</span>
          </li>
        ))}
      </ul>

      {unpricedLaptops.length > 0 && (
        <p>
          <b>Not shown:</b> {unpricedLaptops.map((l) => l.name).join(', ')}. There's no price, so we can't tell if it
          fits your budget.
        </p>
      )}

      {suspicious.length > 0 && (
        <>
          <p>
            <b>Listings that contradict themselves</b> are still shown, but ranked lower and marked with a warning:
          </p>
          <ul>
            {suspicious.map((s) => (
              <li key={s.id}>
                {s.name}: {s.text}
              </li>
            ))}
          </ul>
        </>
      )}

      <p>
        <b>How the ranking works:</b> every laptop is scored on speed, multitasking, storage, graphics, battery,
        weight, screen, buyer rating and price. What you'll use it for decides how much each of those counts. Ratings
        with only a few reviews are pulled toward the average, so 5★ from 2 people doesn't beat 4.2★ from 5,000.
      </p>
    </details>
  );
}
