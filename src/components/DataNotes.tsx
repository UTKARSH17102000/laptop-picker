import { cleaningLog, laptops, unlistedLaptops } from '../data/normalize';

/** Transparency: what we changed in the seller's data, and what we left out. */
export function DataNotes() {
  const flagged = laptops.filter((l) => l.flags.some((f) => f.level === 'warn'));
  return (
    <details className="notes">
      <summary>About this data — what we fixed and why you can trust the ranking</summary>
      <p>
        These {laptops.length} listings come from a seller export that had inconsistent formats. Before ranking, we
        cleaned:
      </p>
      <ul>
        {cleaningLog.map((c) => (
          <li key={c.note}>
            {c.note} <span className="muted">({c.count})</span>
          </li>
        ))}
      </ul>
      {unlistedLaptops.length > 0 && (
        <p>
          <b>Not shown:</b> {unlistedLaptops.map((l) => l.name).join(', ')} — no price listed, so we can't say whether
          it fits your budget.
        </p>
      )}
      {flagged.length > 0 && (
        <>
          <p>
            <b>Listings that contradict themselves</b> are still shown, ranked lower, and marked with a warning:
          </p>
          <ul>
            {flagged.map((l) => (
              <li key={l.id}>
                {l.name}: {l.flags.find((f) => f.level === 'warn')!.text}
              </li>
            ))}
          </ul>
        </>
      )}
      <p>
        <b>How ranking works:</b> each laptop is scored on speed, multitasking, storage, graphics, battery, weight,
        screen, buyer rating and price. What you'll use it for decides how much each one counts. Star ratings with few
        reviews are pulled toward the average, so a 5★ from 2 people doesn't beat 4.2★ from 5,000.
      </p>
    </details>
  );
}
