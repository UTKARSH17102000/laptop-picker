import { useState } from 'react';
import type { Laptop } from '../types';
import { fitLabel, inr, reviewTone, type Scored } from '../lib/scoring';

interface Props {
  result: Scored;
  isTop?: boolean;
  selected: boolean;
  onCompare: () => void;
}

export function LaptopCard({ result, isTop, selected, onCompare }: Props) {
  const [open, setOpen] = useState(false);
  const l = result.laptop;
  const fit = fitLabel(result.fit);
  const tone = reviewTone(l.review);

  return (
    <article className={`card ${selected ? 'selected' : ''} ${l.stock === 'no' ? 'dim' : ''}`}>
      <div className="card-top">
        {isTop && <span className="badge top">Top pick for you</span>}
        <span className={`badge fit ${fit.tone}`} title={`Fit score ${result.fit}/100`}>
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

      <div className="meter" aria-label={`Fit ${result.fit} out of 100`}>
        <span style={{ width: `${result.fit}%` }} className={fit.tone} />
      </div>

      {result.pros.length > 0 && (
        <ul className="pros" aria-label="Why it fits you">
          {result.pros.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}

      {result.cons.length > 0 && (
        <ul className="cons" aria-label="Watch out for">
          {result.cons.map((c) => (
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

/** Formats a value with `fmt`, or returns null if the seller didn't list it. */
function show<T>(value: T | null, fmt: (v: T) => string = String): string | null {
  return value === null || value === '' ? null : fmt(value);
}

const storageText = (gb: number) => (gb >= 1024 ? `${gb / 1024} TB` : `${gb} GB`);
const warrantyText = (months: number) =>
  months % 12 === 0 ? `${months / 12} year${months > 12 ? 's' : ''}` : `${months} months`;

function Specs({ l }: { l: Laptop }) {
  const rows: [string, string | null][] = [
    ['Processor', show(l.cpu)],
    ['Graphics', show(l.gpu)],
    ['Memory (RAM)', show(l.ramGb, (gb) => `${gb} GB`)],
    ['Storage', show(l.storageGb, storageText)],
    ['Screen', show(l.screenIn, (inch) => `${inch}" · ${l.refreshHz ?? 60}Hz`)],
    ['Weight', show(l.weightKg, (kg) => `${kg} kg`)],
    ['Battery', show(l.batteryHrs, (h) => `About ${h} hrs`)],
    ['Software', show(l.os)],
    ['Ports', show(l.ports)],
    ['Backlit keys', show(l.backlit, (b) => (b ? 'Yes' : 'No'))],
    ['Warranty', show(l.warrantyMonths, warrantyText)],
    ['Released', show(l.releaseYear)],
    ['Colour', show(l.colour)],
    ['SKU', show(l.sku)],
  ];

  return (
    <dl className="specs">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value ?? <span className="muted">Not listed</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
