import { useMemo, useState } from 'react';
import type { UseCase } from './types';
import { listedLaptops } from './data/normalize';
import { inr, runsWindowsApps, scoreLaptop, type Scored } from './lib/scoring';
import { Preferences } from './components/Preferences';
import { LaptopCard } from './components/LaptopCard';
import { CompareTray, CompareSheet } from './components/Compare';
import { DataNotes } from './components/DataNotes';

type Sort = 'fit' | 'price' | 'rating';
const MAX_COMPARE = 2;
const STRETCH = 0.15; // show an over-budget pick only if within 15%

export default function App() {
  const [budget, setBudget] = useState(50000);
  const [useCase, setUseCase] = useState<UseCase>('study');
  const [needsWindows, setNeedsWindows] = useState(false);
  const [sort, setSort] = useState<Sort>('fit');
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const scored = useMemo(
    () => listedLaptops.map((l) => scoreLaptop(l, useCase, budget)),
    [useCase, budget],
  );

  const { matches, hidden, stretch } = useMemo(() => {
    const eligible = scored.filter((s) => !needsWindows || runsWindowsApps(s.laptop));
    const inBudget = eligible.filter((s) => !s.overBudget);
    // Out-of-stock stays visible (useful to know) but never outranks something you can buy.
    const rank = (x: Scored, y: Scored) => {
      const stockDiff = Number(x.laptop.stock === 'no') - Number(y.laptop.stock === 'no');
      if (stockDiff) return stockDiff;
      if (sort === 'price') return x.laptop.price! - y.laptop.price!;
      if (sort === 'rating') return (y.laptop.rating ?? 0) - (x.laptop.rating ?? 0);
      return y.fit - x.fit;
    };
    const matches = [...inBudget].sort(rank);
    const bestFit = Math.max(0, ...inBudget.filter((s) => s.laptop.stock !== 'no').map((s) => s.fit));
    // "Worth stretching?" — a slightly pricier laptop that is meaningfully better for this buyer.
    const stretch = eligible
      .filter((s) => s.overBudget && s.laptop.price! <= budget * (1 + STRETCH) && s.laptop.stock !== 'no')
      .filter((s) => s.fit >= bestFit + 5)
      .sort((x, y) => y.fit - x.fit)[0];
    return { matches, hidden: scored.length - matches.length, stretch };
  }, [scored, needsWindows, budget, sort]);

  const cheapest = Math.min(...listedLaptops.map((l) => l.price!));
  const visible = showAll ? matches : matches.slice(0, 6);
  const compared = compareIds
    .map((id) => scored.find((s) => s.laptop.id === id))
    .filter((s): s is Scored => !!s);

  const toggleCompare = (id: number) =>
    setCompareIds((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id].slice(-MAX_COMPARE),
    );

  return (
    <div className="app">
      <header className="hero">
        <h1>Find a laptop you'll feel good about</h1>
        <p>Answer two questions. We'll rank {listedLaptops.length} laptops sold in India and tell you why — in plain words.</p>
      </header>

      <Preferences
        budget={budget}
        onBudget={setBudget}
        useCase={useCase}
        onUseCase={setUseCase}
        needsWindows={needsWindows}
        onNeedsWindows={setNeedsWindows}
      />

      <section className="results" aria-live="polite">
        <div className="results-head">
          <h2>
            {matches.length ? `${matches.length} laptops within ${inr(budget)}` : `Nothing within ${inr(budget)}`}
          </h2>
          {matches.length > 1 && (
            <label className="sort">
              Sort
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                <option value="fit">Best for me</option>
                <option value="price">Lowest price</option>
                <option value="rating">Highest rated</option>
              </select>
            </label>
          )}
        </div>

        {!matches.length && (
          <div className="empty">
            <p>
              The cheapest laptop{needsWindows ? ' with Windows' : ''} here is around {inr(cheapest)}.
            </p>
            <button className="btn" onClick={() => setBudget(Math.ceil((cheapest + 1000) / 5000) * 5000)}>
              Raise budget to see options
            </button>
          </div>
        )}

        {matches.length > 0 && compareIds.length === 0 && (
          <p className="tip">Tip: tap <b>Compare</b> on two laptops to see which is better for you, side by side.</p>
        )}

        <ol className="cards">
          {visible.map((s, i) => (
            <li key={s.laptop.id}>
              <LaptopCard
                s={s}
                isTop={sort === 'fit' && i === 0 && s.laptop.stock !== 'no'}
                selected={compareIds.includes(s.laptop.id)}
                onCompare={() => toggleCompare(s.laptop.id)}
              />
            </li>
          ))}
        </ol>

        {matches.length > 6 && (
          <button className="btn ghost wide" onClick={() => setShowAll((v) => !v)}>
            {showAll ? 'Show fewer' : `Show all ${matches.length}`}
          </button>
        )}

        {stretch && (
          <aside className="stretch">
            <h3>Worth stretching {inr(stretch.laptop.price! - budget)}?</h3>
            <LaptopCard
              s={stretch}
              selected={compareIds.includes(stretch.laptop.id)}
              onCompare={() => toggleCompare(stretch.laptop.id)}
            />
          </aside>
        )}

        {hidden > 0 && (
          <p className="muted small">
            {hidden} more laptops are hidden because they're over budget
            {needsWindows ? " or don't run Windows apps" : ''}.
          </p>
        )}
      </section>

      <DataNotes />

      <CompareTray
        items={compared}
        max={MAX_COMPARE}
        onRemove={toggleCompare}
        onOpen={() => setCompareOpen(true)}
      />
      {compareOpen && compared.length === 2 && (
        <CompareSheet a={compared[0]} b={compared[1]} useCase={useCase} onClose={() => setCompareOpen(false)} />
      )}
    </div>
  );
}
