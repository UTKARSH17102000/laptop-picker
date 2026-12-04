import { useEffect, useRef } from 'react';
import type { UseCase } from '../types';
import { compare, inr, type Scored } from '../lib/scoring';

export function CompareTray({
  items,
  max,
  onRemove,
  onOpen,
}: {
  items: Scored[];
  max: number;
  onRemove: (id: number) => void;
  onOpen: () => void;
}) {
  if (!items.length) return null;
  return (
    <div className="tray" role="region" aria-label="Compare">
      <div className="tray-items">
        {items.map((s) => (
          <button key={s.laptop.id} className="tray-chip" onClick={() => onRemove(s.laptop.id)} aria-label={`Remove ${s.laptop.name}`}>
            {s.laptop.name} <span aria-hidden>×</span>
          </button>
        ))}
        {items.length < max && <span className="muted small">Pick one more to compare</span>}
      </div>
      <button className="btn" disabled={items.length < max} onClick={onOpen}>
        Compare
      </button>
    </div>
  );
}

export function CompareSheet({ a, b, useCase, onClose }: { a: Scored; b: Scored; useCase: UseCase; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { rows, verdict } = compare(a, b, useCase);
  const matters = rows.filter((r) => r.matters);
  const rest = rows.filter((r) => !r.matters);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog ref={ref} className="sheet" onClose={onClose} aria-labelledby="cmp-title">
      <div className="sheet-head">
        <h2 id="cmp-title">Which is better for you?</h2>
        <button className="btn link" onClick={() => ref.current?.close()} aria-label="Close comparison">
          Close
        </button>
      </div>

      <div className="cmp-names">
        {[a, b].map((s) => (
          <div key={s.laptop.id} className="cmp-name">
            <b>{s.laptop.name}</b>
            <span>{inr(s.laptop.price!)}</span>
            <span className="muted small">Fit {s.fit}/100</span>
          </div>
        ))}
      </div>

      <p className="verdict">{verdict}</p>

      <h3 className="cmp-section">What matters for you</h3>
      <Rows rows={matters} />
      <h3 className="cmp-section muted">Also different</h3>
      <Rows rows={rest} />
    </dialog>
  );
}

function Rows({ rows }: { rows: ReturnType<typeof compare>['rows'] }) {
  return (
    <div className="cmp-rows">
      {rows.map((r) => (
        <div key={r.dim} className="cmp-row">
          <div className="cmp-label">{r.label}</div>
          <div className={`cmp-cell ${r.winner === 'a' ? 'win' : ''}`}>{r.a}</div>
          <div className={`cmp-cell ${r.winner === 'b' ? 'win' : ''}`}>{r.b}</div>
        </div>
      ))}
    </div>
  );
}
