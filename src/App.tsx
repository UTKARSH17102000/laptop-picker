import { useMemo, useState } from 'react';
import type { UseCase } from './types';
import { pricedLaptops } from './data/normalize';
import { inr, runsWindowsApps, scoreLaptop, type Scored } from './lib/scoring';
import { Preferences } from './components/Preferences';
import { LaptopCard } from './components/LaptopCard';
import { CompareSheet, CompareTray } from './components/Compare';
import { DataNotes } from './components/DataNotes';

type Sort = 'fit' | 'price' | 'rating';

const PAGE_SIZE = 6;
const MAX_COMPARE = 2;
// Suggest a pricier laptop only if it's at most 15% over budget and clearly better.
const STRETCH_LIMIT = 1.15;
const STRETCH_MIN_GAIN = 5;

const isOut = (s: Scored) => s.laptop.stock === 'no';
// We only recommend a laptop we're sure about: in stock, and nothing in the listing contradicts itself.
const isSafePick = (s: Scored) => s.laptop.stock === 'yes' && !s.laptop.flags.some((f) => f.level === 'warn');

const SORTERS: Record<Sort, (x: Scored, y: Scored) => number> = {
  fit: (x, y) => y.fit - x.fit,
  price: (x, y) => x.laptop.price! - y.laptop.price!,
  rating: (x, y) => (y.laptop.rating ?? 0) - (x.laptop.rating ?? 0),
};

export default function App() {
  const [budget, setBudget] = useState(50000);
  const [useCase, setUseCase] = useState<UseCase>('study');
  const [needsWindows, setNeedsWindows] = useState(false);
  const [sort, setSort] = useState<Sort>('fit');
  const [showAll, setShowAll] = useState(false);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const scored = useMemo(
    () => pricedLaptops.map((l) => scoreLaptop(l, useCase, budget)),
    [useCase, budget],
  );

  const results = useMemo(() => {
    const eligible = needsWindows ? scored.filter((s) => runsWindowsApps(s.laptop)) : scored;
    const inBudget = eligible.filter((s) => !s.overBudget);

    // Out-of-stock laptops stay in the list but always below ones you can buy.
    const matches = inBudget.toSorted((x, y) => Number(isOut(x)) - Number(isOut(y)) || SORTERS[sort](x, y));

    const bestFit = Math.max(0, ...inBudget.filter((s) => !isOut(s)).map((s) => s.fit));
    const stretch = eligible
      .filter((s) => s.overBudget && !isOut(s) && s.laptop.price! <= budget * STRETCH_LIMIT)
      .filter((s) => s.fit >= bestFit + STRETCH_MIN_GAIN)
      .toSorted(SORTERS.fit)[0];

    const topPick = inBudget.filter(isSafePick).toSorted(SORTERS.fit)[0];
    // On "Best for me", the laptop we actually recommend goes first, even if a riskier listing scored higher.
    if (sort === 'fit' && topPick) {
      matches.splice(matches.indexOf(topPick), 1);
      matches.unshift(topPick);
    }
    const cheapest = Math.min(...eligible.map((s) => s.laptop.price!));

    return { matches, stretch, topPick, cheapest, hiddenCount: scored.length - matches.length };
  }, [scored, needsWindows, budget, sort]);

  const { matches, stretch, topPick, cheapest, hiddenCount } = results;
  const suggestedBudget = Math.ceil(cheapest / 5000) * 5000;
  const visible = showAll ? matches : matches.slice(0, PAGE_SIZE);
  const compared = compareIds.flatMap((id) => scored.find((s) => s.laptop.id === id) ?? []);

  function toggleCompare(id: number) {
    setCompareIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id].slice(-MAX_COMPARE)));
  }

  return (
    <div className="app">
      <header className="hero">
        <h1>Find a laptop you'll feel good about</h1>
        <p>Answer two questions and we'll rank {pricedLaptops.length} laptops sold in India, with the reasons in plain words.</p>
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
            {matches.length === 0
              ? `Nothing within ${inr(budget)}`
              : `${matches.length} ${matches.length === 1 ? 'laptop' : 'laptops'} within ${inr(budget)}`}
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

        {matches.length === 0 && (
          <div className="empty">
            <p>
              The cheapest laptop{needsWindows ? ' with Windows' : ''} here costs {inr(cheapest)}.
            </p>
            <button className="btn" onClick={() => setBudget(suggestedBudget)}>
              Show me options up to {inr(suggestedBudget)}
            </button>
          </div>
        )}

        {matches.length > 0 && compareIds.length === 0 && (
          <p className="tip">
            Tip: tap <b>Compare</b> on two laptops to see which suits you better, side by side.
          </p>
        )}

        <ol className="cards">
          {visible.map((s) => (
            <li key={s.laptop.id}>
              <LaptopCard
                result={s}
                isTop={s === topPick}
                selected={compareIds.includes(s.laptop.id)}
                onCompare={() => toggleCompare(s.laptop.id)}
              />
            </li>
          ))}
        </ol>

        {matches.length > PAGE_SIZE && (
          <button className="btn ghost wide" onClick={() => setShowAll((v) => !v)}>
            {showAll ? 'Show fewer' : `Show all ${matches.length}`}
          </button>
        )}

        {stretch && (
          <aside className="stretch">
            <h3>Worth spending {inr(stretch.laptop.price! - budget)} more?</h3>
            <LaptopCard
              result={stretch}
              selected={compareIds.includes(stretch.laptop.id)}
              onCompare={() => toggleCompare(stretch.laptop.id)}
            />
          </aside>
        )}

        {hiddenCount > 0 && (
          <p className="muted small">
            {hiddenCount} more {hiddenCount === 1 ? 'laptop is' : 'laptops are'} hidden because{' '}
            {needsWindows ? "they're over budget or don't run Windows apps" : "they're over budget"}.
          </p>
        )}
      </section>

      <DataNotes />

      <CompareTray items={compared} max={MAX_COMPARE} onRemove={toggleCompare} onOpen={() => setCompareOpen(true)} />
      {compareOpen && compared.length === MAX_COMPARE && (
        <CompareSheet a={compared[0]} b={compared[1]} useCase={useCase} onClose={() => setCompareOpen(false)} />
      )}
    </div>
  );
}
