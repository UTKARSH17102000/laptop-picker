import type { Dim, Laptop, UseCase } from '../types';

/**
 * Scoring = every laptop gets a 0–1 sub-score per dimension (independent of the
 * buyer), then a buyer-specific weighted sum based on what they'll use it for.
 * Every sub-score also has a plain-language sentence, so "why" is never a
 * number — it's the same reasoning that produced the rank.
 */

export const USE_CASES: { id: UseCase; label: string; hint: string; icon: string }[] = [
  { id: 'study', label: 'Studies & everyday', hint: 'Classes, notes, browsing, Netflix', icon: '📚' },
  { id: 'coding', label: 'Coding & multitasking', hint: 'Many apps and tabs, dev tools', icon: '💻' },
  { id: 'gaming', label: 'Gaming & editing', hint: 'Modern games, video, design', icon: '🎮' },
  { id: 'travel', label: 'Carry it everywhere', hint: 'Light, long battery', icon: '🎒' },
];

/** How much each dimension matters per use case. Rows sum to 1. */
export const WEIGHTS: Record<UseCase, Partial<Record<Dim, number>>> = {
  study: { speed: 0.1, memory: 0.1, storage: 0.05, battery: 0.2, portability: 0.15, trust: 0.2, value: 0.2 },
  coding: { speed: 0.25, memory: 0.25, storage: 0.1, battery: 0.1, screen: 0.05, trust: 0.15, value: 0.1 },
  gaming: { graphics: 0.35, speed: 0.2, memory: 0.15, screen: 0.15, trust: 0.1, value: 0.05 },
  travel: { portability: 0.3, battery: 0.3, speed: 0.1, memory: 0.05, trust: 0.15, value: 0.1 },
};

export const DIM_LABEL: Record<Dim, string> = {
  speed: 'Speed',
  memory: 'Multitasking',
  storage: 'Storage',
  graphics: 'Graphics',
  battery: 'Battery',
  portability: 'Weight',
  screen: 'Screen',
  trust: 'Buyer rating',
  value: 'Price',
};

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
export const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

// ---------- per-dimension score + sentence ----------

type Read = { score: number; text: string };

/** Ordered: first match wins, so specific patterns come before generic ones. */
const CPU_TIERS: [RegExp, number, string][] = [
  [/celeron/i, 0.15, 'Entry-level chip — basic tasks only, feels slow with many tabs'],
  [/mediatek/i, 0.2, 'Entry-level chip — basic tasks only, feels slow with many tabs'],
  [/i3/i, 0.4, 'Everyday chip — fine for browsing, docs and classes'],
  [/ryzen 5 7520u/i, 0.45, 'Everyday chip — fine for browsing, docs and classes'],
  [/ryzen 5/i, 0.55, 'Capable chip — handles daily work and light coding well'],
  [/i5-\d+h/i, 0.7, 'Fast chip — built for heavier work and games'],
  [/i5/i, 0.6, 'Capable chip — handles daily work and light coding well'],
  [/i7/i, 0.72, 'Fast chip — comfortable with heavy multitasking'],
  [/ryzen 7/i, 0.85, 'Very fast chip — handles coding, editing and games'],
  [/m2/i, 0.9, 'Very fast, efficient Apple chip'],
  [/m1/i, 0.82, 'Very fast, efficient Apple chip'],
];

function speed(l: Laptop): Read {
  if (!l.cpu) return { score: 0.4, text: 'Processor not listed — ask the seller' };
  const hit = CPU_TIERS.find(([re]) => re.test(l.cpu!));
  return hit ? { score: hit[1], text: hit[2] } : { score: 0.4, text: l.cpu };
}

function memory(l: Laptop): Read {
  if (!l.ramGb) return { score: 0.4, text: 'Memory not listed' };
  return l.ramGb >= 16
    ? { score: 1, text: `${l.ramGb} GB memory — lots of tabs and apps open at once, no slowdown` }
    : { score: 0.45, text: `${l.ramGb} GB memory — fine for everyday use, slows with many apps open` };
}

function storage(l: Laptop): Read {
  const gb = l.storageGb ?? 0;
  if (gb >= 1024) return { score: 1, text: '1 TB storage — room for games, photos and videos' };
  if (gb >= 512) return { score: 0.7, text: '512 GB storage — comfortable for most people' };
  return { score: 0.35, text: `${gb} GB storage — enough for documents, fills up with games or videos` };
}

function graphics(l: Laptop): Read {
  if (/rtx 3050/i.test(l.gpu)) return { score: 0.85, text: `Gaming graphics (${l.gpu}) — modern games at medium settings` };
  if (/rtx 2050/i.test(l.gpu)) return { score: 0.6, text: `Entry gaming graphics (${l.gpu}) — lighter games, low settings` };
  if (/apple/i.test(l.gpu)) return { score: 0.45, text: 'Apple graphics — great for editing, few games on Mac' };
  if (/iris|radeon/i.test(l.gpu)) return { score: 0.25, text: 'Basic graphics — video and casual games only' };
  return { score: 0.1, text: 'Basic graphics — fine for video, not for modern games' };
}

function battery(l: Laptop): Read {
  const h = l.batteryHrs;
  if (h === null) return { score: 0.35, text: 'Battery life not listed — assume a charger nearby' };
  const score = clamp((h - 4) / 8);
  if (h >= 10) return { score, text: `All-day battery (~${h} hrs)` };
  if (h >= 7) return { score, text: `Most of a day on battery (~${h} hrs)` };
  return { score, text: `Short battery (~${h} hrs) — keep the charger handy` };
}

function portability(l: Laptop): Read {
  const w = l.weightKg;
  if (w === null) return { score: 0.4, text: 'Weight not listed' };
  const score = clamp((2.3 - w) / 1.0);
  if (w <= 1.4) return { score, text: `Very light (${w} kg) — easy to carry all day` };
  if (w <= 1.7) return { score, text: `Light (${w} kg) — fine to carry daily` };
  if (w <= 2.0) return { score, text: `Average weight (${w} kg)` };
  return { score, text: `Heavy (${w} kg) — better suited to a desk` };
}

function screen(l: Laptop): Read {
  const hz = l.refreshHz ?? 60;
  const size = l.screenIn ? `${l.screenIn}"` : '';
  const score = clamp((hz - 60) / 84);
  return hz >= 120
    ? { score, text: `Smooth ${hz}Hz ${size} screen — great for games and scrolling` }
    : { score, text: `Standard ${hz}Hz ${size} screen` };
}

/**
 * A 5★ from 2 reviews shouldn't beat a 4.2★ from 5,100. Bayesian average pulls
 * low-review ratings toward the dataset mean (~4.2) until they earn their stars.
 */
export function adjustedRating(l: Laptop): number {
  const prior = 4.2;
  const C = 100;
  const r = l.rating ?? prior;
  return (C * prior + r * l.reviewCount) / (C + l.reviewCount);
}

function trust(l: Laptop): Read {
  const adj = adjustedRating(l);
  const score = clamp((adj - 3.7) / 0.9);
  const reviews = l.reviewCount.toLocaleString('en-IN');
  if (l.reviewCount < 50) return { score, text: `${l.rating}★ but from only ${reviews} reviews — not proven yet` };
  if ((l.rating ?? 0) >= 4.4) return { score, text: `Buyers love it — ${l.rating}★ from ${reviews} reviews` };
  if ((l.rating ?? 0) >= 4.0) return { score, text: `Well rated — ${l.rating}★ from ${reviews} reviews` };
  return { score, text: `Mixed reviews — ${l.rating}★ from ${reviews} reviews` };
}

function value(l: Laptop, budget: number): Read {
  const p = l.price ?? budget;
  // 1 at half the budget or less, 0 at the budget, negative-clamped above it.
  const score = clamp((budget - p) / (budget * 0.5));
  const saved = budget - p;
  if (saved >= 5000) return { score, text: `${inr(saved)} under your budget` };
  if (saved >= 0) return { score, text: 'Right at your budget' };
  return { score: 0, text: `${inr(-saved)} over your budget` };
}

export function readDim(dim: Dim, l: Laptop, budget: number): Read {
  switch (dim) {
    case 'speed': return speed(l);
    case 'memory': return memory(l);
    case 'storage': return storage(l);
    case 'graphics': return graphics(l);
    case 'battery': return battery(l);
    case 'portability': return portability(l);
    case 'screen': return screen(l);
    case 'trust': return trust(l);
    case 'value': return value(l, budget);
  }
}

// ---------- whole-laptop verdict ----------

export interface Watchout {
  text: string;
  /** decision-changing vs good-to-know */
  level: 'warn' | 'info';
}

export interface Scored {
  laptop: Laptop;
  /** 0–100 */
  fit: number;
  reads: Record<Dim, Read>;
  pros: string[];
  cons: Watchout[];
  overBudget: boolean;
}

const NEGATIVE_REVIEW = /awful|terrible|loud|hot|slow|tinny|average|pricey|heavy/i;

function softwareWatchout(l: Laptop): Watchout | null {
  if (/dos|no os/i.test(l.os))
    return { level: 'warn', text: "No Windows included — you'll have to buy and install it (extra cost, often several thousand ₹)" };
  if (/chrome/i.test(l.os))
    return { level: 'warn', text: "Runs ChromeOS — can't install most Windows apps (desktop MS Office, many college/work tools)" };
  return null;
}

export const runsWindowsApps = (l: Laptop) => /windows/i.test(l.os);

const ALL_DIMS = Object.keys(DIM_LABEL) as Dim[];

export function scoreLaptop(l: Laptop, useCase: UseCase, budget: number): Scored {
  const weights = WEIGHTS[useCase];
  const reads = Object.fromEntries(ALL_DIMS.map((d) => [d, readDim(d, l, budget)])) as Record<Dim, Read>;

  let fit = 0;
  for (const d of ALL_DIMS) fit += (weights[d] ?? 0) * reads[d].score;
  // Contradictory listings are risky to buy — nudge them down rather than hide them.
  const warnFlags = l.flags.filter((f) => f.level === 'warn').length;
  fit = clamp(fit - warnFlags * 0.08);

  const relevant = ALL_DIMS.filter((d) => (weights[d] ?? 0) >= 0.1);
  const pros = relevant
    .filter((d) => reads[d].score >= 0.6)
    .sort((a, b) => weights[b]! * reads[b].score - weights[a]! * reads[a].score)
    .slice(0, 3)
    .map((d) => reads[d].text);

  const cons: Watchout[] = relevant
    .filter((d) => reads[d].score <= 0.35 && d !== 'value')
    .sort((a, b) => weights[b]! * (1 - reads[b].score) - weights[a]! * (1 - reads[a].score))
    .slice(0, 2)
    .map((d) => ({ level: 'info' as const, text: reads[d].text }));

  const sw = softwareWatchout(l);
  if (sw) cons.unshift(sw);
  for (const f of l.flags) if (f.level === 'warn') cons.unshift(f);
  if (l.stock === 'no') cons.unshift({ level: 'warn', text: 'Currently out of stock' });

  return {
    laptop: l,
    fit: Math.round(fit * 100),
    reads,
    pros,
    cons,
    overBudget: (l.price ?? 0) > budget,
  };
}

export function fitLabel(fit: number): { label: string; tone: 'great' | 'good' | 'ok' } {
  if (fit >= 65) return { label: 'Great fit', tone: 'great' };
  if (fit >= 50) return { label: 'Good fit', tone: 'good' };
  return { label: 'Okay fit', tone: 'ok' };
}

export const reviewTone = (review: string): 'positive' | 'negative' | null =>
  !review ? null : NEGATIVE_REVIEW.test(review) ? 'negative' : 'positive';

// ---------- head-to-head ----------

export interface CompareRow {
  dim: Dim;
  label: string;
  a: string;
  b: string;
  winner: 'a' | 'b' | null;
  /** matters for this buyer's use case */
  matters: boolean;
}

export function compare(a: Scored, b: Scored, useCase: UseCase): { rows: CompareRow[]; verdict: string } {
  const w = WEIGHTS[useCase];
  const rows: CompareRow[] = ALL_DIMS.map((d): CompareRow => {
    const diff = a.reads[d].score - b.reads[d].score;
    return {
      dim: d,
      label: DIM_LABEL[d],
      a: d === 'value' ? inr(a.laptop.price!) : a.reads[d].text,
      b: d === 'value' ? inr(b.laptop.price!) : b.reads[d].text,
      winner: Math.abs(diff) < 0.05 ? null : diff > 0 ? 'a' : 'b',
      matters: (w[d] ?? 0) >= 0.1,
    };
  }).sort((x, y) => (w[y.dim] ?? 0) - (w[x.dim] ?? 0));

  const [win, lose, side]: [Scored, Scored, 'a' | 'b'] = a.fit >= b.fit ? [a, b, 'a'] : [b, a, 'b'];
  const useLabel = USE_CASES.find((u) => u.id === useCase)!.label.toLowerCase();
  const winsOn = rows.filter((r) => r.matters && r.winner === side).map((r) => r.label.toLowerCase());
  const losesOn = rows.filter((r) => r.matters && r.winner && r.winner !== side).map((r) => r.label.toLowerCase());

  let verdict: string;
  if (Math.abs(a.fit - b.fit) < 4) {
    verdict = `It's close for ${useLabel}. Pick on what you care about most: ${win.laptop.name} wins on ${winsOn.join(', ') || 'little'}; ${lose.laptop.name} wins on ${losesOn.join(', ') || 'little'}.`;
  } else {
    verdict = `For ${useLabel}, ${win.laptop.name} is the better pick${winsOn.length ? ` — better ${winsOn.slice(0, 3).join(', ')}` : ''}.`;
    if (losesOn.length) verdict += ` ${lose.laptop.name} still wins on ${losesOn.join(', ')}.`;
  }
  return { rows, verdict };
}
