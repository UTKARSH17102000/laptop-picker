import type { Dim, Laptop, UseCase } from '../types';

// Each laptop gets a 0-1 score on every dimension, plus a sentence saying what
// that score means. The buyer's use case decides how much each dimension counts.
// The "why" text comes from the same scores as the ranking, so they always agree.

export const USE_CASES: { id: UseCase; label: string; hint: string; icon: string }[] = [
  { id: 'study', label: 'Studies & everyday', hint: 'Classes, notes, browsing, Netflix', icon: '📚' },
  { id: 'coding', label: 'Coding & multitasking', hint: 'Many apps and tabs, dev tools', icon: '💻' },
  { id: 'gaming', label: 'Gaming & editing', hint: 'Modern games, video, design', icon: '🎮' },
  { id: 'travel', label: 'Carry it everywhere', hint: 'Light, long battery', icon: '🎒' },
];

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

const DIMS = Object.keys(DIM_LABEL) as Dim[];

// Each row adds up to 1. Dimensions left out don't count for that use case.
const WEIGHTS: Record<UseCase, Partial<Record<Dim, number>>> = {
  study: { speed: 0.1, memory: 0.1, storage: 0.05, battery: 0.2, portability: 0.15, trust: 0.2, value: 0.2 },
  coding: { speed: 0.25, memory: 0.25, storage: 0.1, battery: 0.1, screen: 0.05, trust: 0.15, value: 0.1 },
  gaming: { graphics: 0.45, speed: 0.2, memory: 0.15, screen: 0.05, trust: 0.1, value: 0.05 },
  travel: { portability: 0.3, battery: 0.3, speed: 0.1, memory: 0.05, trust: 0.15, value: 0.1 },
};

const weightOf = (useCase: UseCase, d: Dim) => WEIGHTS[useCase][d] ?? 0;
const matters = (useCase: UseCase, d: Dim) => weightOf(useCase, d) >= 0.1;

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export const inr = (n: number) => rupees.format(n);

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** "a", "a and b", "a, b and c" */
const listOf = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

interface Reading {
  score: number;
  text: string;
}

// First match wins, so the H-series i5 has to come before the plain i5.
const CPU_TIERS: [RegExp, number, string][] = [
  [/celeron|mediatek/i, 0.15, 'Entry-level chip, fine for basic tasks only'],
  [/i3|ryzen 5 7520u/i, 0.4, 'Everyday chip, good for browsing, docs and classes'],
  [/i5-\d+h/i, 0.7, 'Fast chip, built for heavier work and games'],
  [/i5|ryzen 5/i, 0.58, 'Capable chip, handles daily work and light coding'],
  [/i7/i, 0.72, 'Fast chip, comfortable with heavy multitasking'],
  [/ryzen 7/i, 0.85, 'Very fast chip, handles coding, editing and games'],
  [/apple m/i, 0.85, 'Very fast and efficient Apple chip'],
];

const READERS: Record<Dim, (l: Laptop, budget: number) => Reading> = {
  speed(l) {
    const tier = l.cpu && CPU_TIERS.find(([re]) => re.test(l.cpu!));
    if (tier) return { score: tier[1], text: tier[2] };
    return { score: 0.4, text: l.cpu ?? 'Processor not listed, ask the seller' };
  },

  memory(l) {
    if (!l.ramGb) return { score: 0.4, text: 'Memory not listed' };
    if (l.ramGb >= 16) return { score: 1, text: `${l.ramGb} GB memory, keeps lots of apps and tabs open without slowing down` };
    return { score: 0.45, text: `${l.ramGb} GB memory, fine for everyday use but slows with many apps open` };
  },

  storage(l) {
    const gb = l.storageGb ?? 0;
    if (gb >= 1024) return { score: 1, text: '1 TB storage, room for games, photos and videos' };
    if (gb >= 512) return { score: 0.7, text: '512 GB storage, enough for most people' };
    return { score: 0.35, text: `${gb} GB storage, fine for documents but fills up with games or videos` };
  },

  graphics(l) {
    if (/rtx 3050/i.test(l.gpu)) return { score: 0.85, text: `Gaming graphics (${l.gpu}), runs modern games at medium settings` };
    if (/rtx 2050/i.test(l.gpu)) return { score: 0.6, text: `Entry gaming graphics (${l.gpu}), lighter games on low settings` };
    if (/apple/i.test(l.gpu)) return { score: 0.45, text: 'Apple graphics, great for editing but few games run on Mac' };
    if (/iris|radeon/i.test(l.gpu)) return { score: 0.25, text: 'Basic graphics, fine for video and casual games' };
    return { score: 0.1, text: 'Basic graphics, fine for video but not for modern games' };
  },

  battery(l) {
    const h = l.batteryHrs;
    if (h === null) return { score: 0.35, text: 'Battery life not listed, so plan on keeping a charger nearby' };
    const score = clamp((h - 4) / 8);
    if (h >= 10) return { score, text: `All-day battery (about ${h} hrs)` };
    if (h >= 7) return { score, text: `Lasts most of a day (about ${h} hrs)` };
    return { score, text: `Short battery (about ${h} hrs), keep the charger handy` };
  },

  portability(l) {
    const kg = l.weightKg;
    if (kg === null) return { score: 0.4, text: 'Weight not listed' };
    const score = clamp(2.3 - kg); // 1.3 kg or less = 1, 2.3 kg or more = 0
    if (kg <= 1.4) return { score, text: `Very light at ${kg} kg, easy to carry all day` };
    if (kg <= 1.7) return { score, text: `Light at ${kg} kg, fine to carry daily` };
    if (kg <= 2.0) return { score, text: `Average weight (${kg} kg)` };
    return { score, text: `Heavy at ${kg} kg, better on a desk` };
  },

  screen(l) {
    const hz = l.refreshHz ?? 60;
    const size = l.screenIn ? `${l.screenIn}" ` : '';
    const score = clamp((hz - 60) / 84);
    if (hz >= 120) return { score, text: `Smooth ${hz}Hz ${size}screen, nice for games and scrolling` };
    return { score, text: `Standard ${hz}Hz ${size}screen` };
  },

  trust(l) {
    const score = clamp((adjustedRating(l) - 3.7) / 0.9);
    const stars = `${l.rating}★ from ${l.reviewCount.toLocaleString('en-IN')} reviews`;
    if (l.reviewCount < 50) return { score, text: `Rated ${l.rating}★ but by only ${l.reviewCount} people, so not proven yet` };
    if ((l.rating ?? 0) >= 4.4) return { score, text: `Buyers love it: ${stars}` };
    if ((l.rating ?? 0) >= 4.0) return { score, text: `Well rated: ${stars}` };
    return { score, text: `Mixed reviews: ${stars}` };
  },

  value(l, budget) {
    const left = budget - (l.price ?? budget);
    // 1 at half the budget or less, 0 at the budget and above.
    const score = clamp(left / (budget / 2));
    if (left >= 5000) return { score, text: `${inr(left)} under your budget` };
    if (left >= 0) return { score, text: 'Right at your budget' };
    return { score, text: `${inr(-left)} over your budget` };
  },
};

/**
 * A 5★ from 2 reviews shouldn't beat 4.2★ from 5,100. This pulls ratings with
 * few reviews toward the overall average until they have enough reviews to count.
 */
function adjustedRating(l: Laptop) {
  const average = 4.2;
  const weight = 100;
  return (weight * average + (l.rating ?? average) * l.reviewCount) / (weight + l.reviewCount);
}

export interface Watchout {
  level: 'warn' | 'info';
  text: string;
}

export interface Scored {
  laptop: Laptop;
  /** 0-100 */
  fit: number;
  readings: Record<Dim, Reading>;
  pros: string[];
  cons: Watchout[];
  overBudget: boolean;
}

export const runsWindowsApps = (l: Laptop) => /windows/i.test(l.os);

function softwareWatchout(l: Laptop): Watchout | null {
  if (/no os/i.test(l.os))
    return { level: 'warn', text: "No Windows included. You'll need to buy and install it, which usually costs a few thousand rupees" };
  if (/chrome/i.test(l.os))
    return { level: 'warn', text: "Runs ChromeOS, which can't install most Windows apps (desktop MS Office, many college and work tools)" };
  return null;
}

export function scoreLaptop(l: Laptop, useCase: UseCase, budget: number): Scored {
  const readings = {} as Record<Dim, Reading>;
  let fit = 0;
  for (const d of DIMS) {
    readings[d] = READERS[d](l, budget);
    fit += weightOf(useCase, d) * readings[d].score;
  }

  // A listing that contradicts itself is a risky buy, so it ranks lower.
  const warnings = l.flags.filter((f) => f.level === 'warn');
  fit = clamp(fit - warnings.length * 0.15);

  const relevant = DIMS.filter((d) => matters(useCase, d));
  const impact = (d: Dim, s: number) => weightOf(useCase, d) * s;

  const pros = relevant
    .filter((d) => readings[d].score >= 0.6)
    .sort((a, b) => impact(b, readings[b].score) - impact(a, readings[a].score))
    .slice(0, 3)
    .map((d) => readings[d].text);

  const weakSpots: Watchout[] = relevant
    .filter((d) => d !== 'value' && readings[d].score <= 0.35)
    .sort((a, b) => impact(b, 1 - readings[b].score) - impact(a, 1 - readings[a].score))
    .slice(0, 2)
    .map((d) => ({ level: 'info', text: readings[d].text }));

  const software = softwareWatchout(l);
  const cons: Watchout[] = [
    ...(l.stock === 'no' ? [{ level: 'warn' as const, text: 'Out of stock right now' }] : []),
    ...warnings,
    ...(software ? [software] : []),
    ...weakSpots,
  ];

  return { laptop: l, fit: Math.round(fit * 100), readings, pros, cons, overBudget: (l.price ?? 0) > budget };
}

export function fitLabel(fit: number) {
  if (fit >= 65) return { label: 'Great fit', tone: 'great' } as const;
  if (fit >= 50) return { label: 'Good fit', tone: 'good' } as const;
  return { label: 'Okay fit', tone: 'ok' } as const;
}

const NEGATIVE_WORDS = /awful|terrible|loud|hot|slow|tinny|average|pricey|heavy/i;

export const reviewTone = (review: string) =>
  !review ? null : NEGATIVE_WORDS.test(review) ? ('negative' as const) : ('positive' as const);

export interface CompareRow {
  dim: Dim;
  label: string;
  a: string;
  b: string;
  winner: 'a' | 'b' | null;
  matters: boolean;
}

export function compare(a: Scored, b: Scored, useCase: UseCase) {
  const rows: CompareRow[] = DIMS.map((d): CompareRow => {
    const diff = a.readings[d].score - b.readings[d].score;
    return {
      dim: d,
      label: DIM_LABEL[d],
      a: d === 'value' ? inr(a.laptop.price!) : a.readings[d].text,
      b: d === 'value' ? inr(b.laptop.price!) : b.readings[d].text,
      // Small gaps (1.28 kg vs 1.36 kg) aren't worth calling a win.
      winner: Math.abs(diff) < 0.1 ? null : diff > 0 ? 'a' : 'b',
      matters: matters(useCase, d),
    };
  }).sort((x, y) => weightOf(useCase, y.dim) - weightOf(useCase, x.dim));

  const betterOn = (side: 'a' | 'b') =>
    rows.filter((r) => r.matters && r.winner === side).map((r) => r.label.toLowerCase());

  const useLabel = USE_CASES.find((u) => u.id === useCase)!.label.toLowerCase();
  const [first, second] = a.fit >= b.fit ? [a, b] : [b, a];
  const firstWins = betterOn(first === a ? 'a' : 'b');
  const secondWins = betterOn(first === a ? 'b' : 'a');

  let verdict: string;
  if (first.fit - second.fit < 4) {
    verdict = `Too close to call for ${useLabel}.`;
    if (firstWins.length) verdict += ` ${first.laptop.name} is better on ${listOf(firstWins)}.`;
    if (secondWins.length) verdict += ` ${second.laptop.name} is better on ${listOf(secondWins)}.`;
  } else {
    verdict = `For ${useLabel}, ${first.laptop.name} is the better pick`;
    verdict += firstWins.length ? `: better ${listOf(firstWins.slice(0, 3))}.` : '.';
    if (secondWins.length) verdict += ` ${second.laptop.name} is still better on ${listOf(secondWins)}.`;
  }

  return { rows, verdict };
}
