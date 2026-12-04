import rawData from './products.json';
import type { Flag, Laptop, Stock } from '../types';

// The seller export mixes formats (prices as "₹54,990", weights in grams,
// specs nested under `specs`, five spellings of "in stock" and so on).
// Everything gets cleaned here once, so the rest of the app only deals with
// one Laptop type. Each fix is counted so the UI can say what was changed.

type RawLaptop = Record<string, unknown> & { specs?: Record<string, unknown> };

const fixCounts = new Map<string, number>();
const logFix = (note: string) => fixCounts.set(note, (fixCounts.get(note) ?? 0) + 1);

function toNumber(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  const match = v.replace(/,/g, '').match(/\d+(\.\d+)?/);
  return match ? Number(match[0]) : null;
}

const toText = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);

function parsePrice(v: unknown) {
  if (typeof v === 'string') logFix('Prices written as text ("₹54,990", "Rs 64,990") turned into numbers');
  const price = toNumber(v);
  if (!price) {
    logFix('Laptops with no price (or ₹0) left out of the results');
    return null;
  }
  return price;
}

function parseWeight(v: unknown) {
  const kg = toNumber(v);
  // Nothing here weighs 20 kg, so a big number means grams.
  if (kg !== null && kg > 20) {
    logFix('Weights given in grams (like 1850) turned into kg');
    return kg / 1000;
  }
  return kg;
}

function parseScreen(v: unknown) {
  if (typeof v !== 'string') return toNumber(v);
  logFix('Screen sizes written as text ("15.6 inch", "39.6 cm") turned into inches');
  const n = toNumber(v);
  return n !== null && /cm/i.test(v) ? Math.round((n / 2.54) * 10) / 10 : n;
}

function parseStock(v: unknown): Stock {
  if (v !== 'yes' && v !== 'no') logFix('Stock written different ways ("Yes", "in_stock", "unknown", blank) made consistent');
  const s = String(v).toLowerCase();
  if (s === 'yes' || s === 'in_stock') return 'yes';
  if (s === 'no') return 'no';
  return 'unknown';
}

function parseWarranty(v: unknown) {
  if (typeof v !== 'string') return toNumber(v);
  logFix('Warranty written as text ("1 year") turned into months');
  const n = toNumber(v);
  return n !== null && /year/i.test(v) ? n * 12 : n;
}

function parseYear(v: unknown) {
  if (typeof v === 'string') logFix('Release dates like "2023-08" cut down to the year');
  return toNumber(v);
}

function parseOs(v: unknown) {
  const os = toText(v) ?? 'Unknown';
  if (os === 'Mac OS') {
    logFix('"Mac OS" and "macOS" merged');
    return 'macOS';
  }
  return os;
}

function parseCpu(v: unknown) {
  const cpu = toText(v);
  const short = cpu?.match(/^i([357]) (\d+)th gen$/i);
  if (short) {
    logFix('Short CPU names ("i5 12th gen") written out in full');
    return `Intel Core i${short[1]} (${short[2]}th gen)`;
  }
  return cpu;
}

function findProblems(l: Omit<Laptop, 'flags'>): Flag[] {
  const flags: Flag[] = [];
  const hasAppleChip = /apple/i.test(l.cpu ?? '');

  if (l.brand !== 'Apple' && (hasAppleChip || l.os === 'macOS')) {
    const claim = hasAppleChip ? 'an Apple chip' : 'macOS';
    flags.push({ level: 'warn', text: `Listed as a ${l.brand} with ${claim}, which isn't possible, so some specs are wrong. Check with the seller.` });
  }
  if (/celeron|mediatek/i.test(l.cpu ?? '') && /rtx/i.test(l.gpu)) {
    flags.push({ level: 'warn', text: `A basic ${l.cpu} with ${l.gpu} graphics is an odd pairing. The specs may be listed wrong.` });
  }
  if (l.brand === 'Apple' && l.price !== null && l.price < 40000) {
    flags.push({ level: 'warn', text: 'This price is far below what this MacBook normally sells for. Make sure it is new and genuine before paying.' });
  }

  if (l.reviewCount < 50) flags.push({ level: 'info', text: `Only ${l.reviewCount} reviews so far, so the star rating doesn't mean much yet.` });
  if (l.batteryHrs === null) flags.push({ level: 'info', text: "Battery life isn't listed." });
  if (l.stock === 'unknown') flags.push({ level: 'info', text: "Stock isn't confirmed. Check before you count on it." });
  if (l.warrantyMonths === null) flags.push({ level: 'info', text: "Warranty isn't listed. Ask the seller." });

  return flags;
}

function normalize(raw: RawLaptop): Laptop {
  if (raw.specs) logFix('RAM, storage and weight moved out of a nested "specs" field');
  const spec = (key: string) => raw[key] ?? raw.specs?.[key];

  const brand = toText(raw.brand) ?? 'Unknown';
  const model = toText(raw.model) ?? '';

  const laptop = {
    id: Number(raw.id),
    brand,
    model,
    name: `${brand} ${model}`.trim(),
    price: parsePrice(raw.price),
    ramGb: toNumber(spec('ram_gb')),
    storageGb: toNumber(spec('storage_gb')),
    weightKg: parseWeight(spec('weight_kg')),
    batteryHrs: toNumber(raw.battery_hrs),
    rating: toNumber(raw.rating),
    reviewCount: toNumber(raw.review_count) ?? 0,
    review: toText(raw.review) ?? '',
    stock: parseStock(raw.in_stock),
    cpu: parseCpu(raw.cpu),
    gpu: toText(raw.gpu) ?? 'Integrated',
    screenIn: parseScreen(raw.screen_in),
    refreshHz: toNumber(raw.refresh_hz),
    os: parseOs(raw.os),
    ports: toText(raw.ports),
    warrantyMonths: parseWarranty(raw.warranty_months),
    releaseYear: parseYear(raw.release_year),
    seller: toText(raw.seller) ?? 'Unknown seller',
    discountPct: toNumber(raw.discount_pct),
    colour: toText(raw.colour) ?? '',
    backlit: typeof raw.backlit_keyboard === 'boolean' ? raw.backlit_keyboard : null,
    sku: toText(raw.sku) ?? '',
  };

  return { ...laptop, flags: findProblems(laptop) };
}

export const laptops = (rawData as RawLaptop[]).map(normalize);
export const pricedLaptops = laptops.filter((l) => l.price !== null);
export const unpricedLaptops = laptops.filter((l) => l.price === null);

export const cleaningLog = [...fixCounts].map(([note, count]) => ({ note, count }));
