import { useState } from 'react';
import type { Laptop } from '../types';
import { fitLabel, inr, reviewTone, type Scored } from '../lib/scoring';

interface Props {
  s: Scored;
  isTop?: boolean;
  selected: boolean;
  onCompare: () => void;
}

export function LaptopCard({ s, isTop, selected, onCompare }: Props) {
  const [open, setOpen] = useState(false);
  const l = s.laptop;
  const fit = fitLabel(s.fit);
  const tone = reviewTone(l.review);

  return (
    <article className={`card ${selected ? 'selected' : ''} ${l.stock === 'no' ? 'dim' : ''}`}>
      <div className="card-top">
        {isTop && <span className="badge top">Top pick for you</span>}
        <span className={`badge fit ${fit.tone}`} title={`Fit score ${s.fit}/100`}>
          {fit.label}
        </span>
        {l.stock === 'no' && <span className="badge out">Out of stock</span>}
        {l.stock === 'unknown' && <span className="badge unknown">Stock unconfirmed</span>}
      </div>

      <h3 className="name">{l.name}</h3>
      <div className="price-row">
        <span className="price">{inr(l.price!)}</span>
        <span className="seller">
          at {l.seller}
          {l.discountPct ? ` · ${l.discountPct}% off` : ''}
        </span>
      </div>

      <div className="meter" aria-label={`Fit ${s.fit} out of 100`}>
        <span style={{ width: `${s.fit}%` }} className={fit.tone} />
      </div>

      {s.pros.length > 0 && (
        <ul className="pros" aria-label="Why it fits you">
          {s.pros.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}

      {s.cons.length > 0 && (
        <ul className="cons" aria-label="Watch out for">
          {s.cons.map((c) => (
            <li key={c.text} className={c.level}>
              {c.text}
            </li>
          ))}
        </ul>
      )}

      {tone && (
        <blockquote className={`review ${tone}`}>
          “{l.review}” <span>— a buyer</span>
        </blockquote>
      )}

      <div className="actions">
        <button className={`btn ${selected ? '' : 'ghost'}`} aria-pressed={selected} onClick={onCompare}>
          {selected ? '✓ Comparing' : 'Compare'}
        </button>
        <button className="btn link" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? 'Hide specs' : 'Full specs'}
        </button>
      </div>

      {open && <Specs l={l} />}
    </article>
  );
}

function Specs({ l }: { l: Laptop }) {
  const rows: [string, string | number | null][] = [
    ['Processor', l.cpu],
    ['Graphics', l.gpu],
    ['Memory (RAM)', l.ramGb && `${l.ramGb} GB`],
    ['Storage', l.storageGb && (l.storageGb >= 1024 ? `${l.storageGb / 1024} TB` : `${l.storageGb} GB`)],
    ['Screen', l.screenIn && `${l.screenIn}" · ${l.refreshHz}Hz`],
    ['Weight', l.weightKg && `${l.weightKg} kg`],
    ['Battery', l.batteryHrs && `~${l.batteryHrs} hrs`],
    ['Software', l.os],
    ['Ports', l.ports],
    ['Backlit keys', l.backlit === null ? null : l.backlit ? 'Yes' : 'No'],
    ['Warranty', l.warrantyMonths && `${l.warrantyMonths / 12} year${l.warrantyMonths > 12 ? 's' : ''}`],
    ['Released', l.releaseYear],
    ['Colour', l.colour],
    ['SKU', l.sku],
  ];
  return (
    <dl className="specs">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v ?? <span className="muted">Not listed</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
