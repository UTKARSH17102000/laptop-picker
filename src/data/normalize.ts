import rawData from './products.json';
import type { Flag, Laptop, Stock } from '../types';

/**
 * The seller export is messy. Every fix is applied here, once, and logged so
 * the UI can be honest about what was changed ("About this data").
 *
 * Found in products.json:
 *  - price as number, "₹54,990", "Rs 64,990", or 0
 *  - ram/storage/weight sometimes nested under `specs`
 *  - weight sometimes in grams (1850)
 *  - screen as 15.6, "15.6 inch" or "39.6 cm"
 *  - in_stock as "yes" | "Yes" | "in_stock" | "no" | "unknown" | null
 *  - warranty as 12 or "1 year"; release_year as 2023 or "2023-08"
 *  - "Mac OS" vs "macOS"; CPU "i5 12th gen"
 *  - contradictory listings (ThinkPad with Apple M1 + macOS, Dell with macOS)
 */

type Raw = Record<string, unknown> & { specs?: Record<string, unknown> };

const fixCounts = new Map<string, number>();
const logFix = (msg: string) => fixCounts.set(msg, (fixCounts.get(msg) ?? 0) + 1);

function toNum(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') {
    const m = v.replace(/,/g, '').match(/\d+(\.\d+)?/);
    return m ? Number(m[0]) : null;
  }
  return null;
}

const toStr = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() ? v.trim() : null;

function parsePrice(v: unknown): number | null {
  if (typeof v === 'string') logFix('Prices written as text ("₹54,990", "Rs 64,990") converted to numbers');
  const n = toNum(v);
  if (!n) {
    logFix('Listings with a missing or ₹0 price hidden from recommendations');
    return null;
  }
  return n;
}

function parseWeight(v: unknown): number | null {
  const n = toNum(v);
  if (n === null) return null;
  // No laptop weighs 20+ kg — those values are grams.
  if (n > 20) {
    logFix('Weights entered in grams (e.g. 1850) converted to kg');
    return Math.round(n) / 1000;
  }
  return n;
}

function parseScreen(v: unknown): number | null {
  if (typeof v === 'number') return v;
  const n = toNum(v);
  if (n === null) return null;
  logFix('Screen sizes written as text ("15.6 inch", "39.6 cm") converted to inches');
  return typeof v === 'string' && /cm/i.test(v) ? Math.round((n / 2.54) * 10) / 10 : n;
}

function parseStock(v: unknown): Stock {
  const s = typeof v === 'string' ? v.toLowerCase().trim() : '';
  if (v !== 'yes' && v !== 'no') logFix('Stock status written inconsistently ("Yes", "in_stock", "unknown", blank) standardised');
  if (s === 'yes' || s === 'in_stock') return 'yes';
  if (s === 'no') return 'no';
  return 'unknown';
}

function parseWarranty(v: unknown): number | null {
  if (typeof v === 'number') return v;
  if (v == null) {
    logFix('Listings with no warranty info');
    return null;
  }
  const n = toNum(v);
  if (n === null) return null;
  logFix('Warranty written as text ("1 year") converted to months');
  return typeof v === 'string' && /year/i.test(v) ? n * 12 : n;
}

function parseYear(v: unknown): number | null {
  if (typeof v === 'number') return v;
  if (v == null) return null;
  logFix('Release dates like "2023-08" reduced to the year');
  return toNum(v);
}

function parseOs(v: unknown): string {
  const s = toStr(v) ?? 'Unknown';
  if (/^mac ?os$/i.test(s) && s !== 'macOS') {
    logFix('"Mac OS" and "macOS" merged');
    return 'macOS';
  }
  return s;
}

function parseCpu(v: unknown): string | null {
  const s = toStr(v);
  if (!s) {
    logFix('Listings with no processor listed');
    return null;
  }
  const short = s.match(/^i([357]) (\d+)th gen$/i);
  if (short) {
    logFix('Shorthand CPU names ("i5 12th gen") expanded');
    return `Intel Core i${short[1]} (${short[2]}th gen)`;
  }
  return s;
}

const isEntryCpu = (cpu: string | null) => !!cpu && /celeron|mediatek/i.test(cpu);
const isDedicatedGpu = (gpu: string) => /rtx|gtx/i.test(gpu);

function qualityFlags(l: Omit<Laptop, 'flags'>): Flag[] {
  const flags: Flag[] = [];
  const isApple = l.brand === 'Apple';
  if (!isApple && (/apple/i.test(l.cpu ?? '') || l.os === 'macOS')) {
    flags.push({
      level: 'warn',
      text: `Listing says ${l.brand} with ${/apple/i.test(l.cpu ?? '') ? 'an Apple chip' : 'macOS'} — that isn't possible, so some specs are wrong. Confirm with the seller.`,
    });
  }
  if (isEntryCpu(l.cpu) && isDedicatedGpu(l.gpu)) {
    flags.push({
      level: 'warn',
      text: `An entry-level ${l.cpu} paired with ${l.gpu} graphics is very unusual — specs may be mis-listed.`,
    });
  }
  if (isApple && l.price !== null && l.price < 40000) {
    flags.push({
      level: 'warn',
      text: 'Price is far below what this MacBook usually sells for — confirm it is new and genuine before paying.',
    });
  }
  if (l.reviewCount < 50) {
    flags.push({
      level: 'info',
      text: `Only ${l.reviewCount} review${l.reviewCount === 1 ? '' : 's'} — the star rating isn't reliable yet.`,
    });
  }
  if (l.batteryHrs === null) flags.push({ level: 'info', text: 'Battery life not listed by the seller.' });
  if (l.stock === 'unknown') flags.push({ level: 'info', text: 'Stock not confirmed — check before you plan around it.' });
  if (l.warrantyMonths === null) flags.push({ level: 'info', text: 'Warranty not listed — ask the seller.' });
  return flags;
}

function normalize(r: Raw): Laptop {
  if (r.specs) logFix('RAM/storage/weight nested under "specs" flattened');
  const spec = (k: string) => (r[k] !== undefined ? r[k] : r.specs?.[k]);
  if (r.battery_hrs == null) logFix('Listings with no battery life');

  const brand = toStr(r.brand) ?? 'Unknown';
  const model = toStr(r.model) ?? 'Unknown';
  const base = {
    id: Number(r.id),
    brand,
    model,
    name: `${brand} ${model}`,
    price: parsePrice(r.price),
    ramGb: toNum(spec('ram_gb')),
    storageGb: toNum(spec('storage_gb')),
    weightKg: parseWeight(spec('weight_kg')),
    batteryHrs: toNum(r.battery_hrs),
    rating: toNum(r.rating),
    reviewCount: toNum(r.review_count) ?? 0,
    review: toStr(r.review) ?? '',
    stock: parseStock(r.in_stock),
    cpu: parseCpu(r.cpu),
    gpu: toStr(r.gpu) ?? 'Integrated',
    screenIn: parseScreen(r.screen_in),
    refreshHz: toNum(r.refresh_hz),
    os: parseOs(r.os),
    ports: toStr(r.ports),
    warrantyMonths: parseWarranty(r.warranty_months),
    releaseYear: parseYear(r.release_year),
    seller: toStr(r.seller) ?? 'Unknown seller',
    discountPct: toNum(r.discount_pct),
    colour: toStr(r.colour) ?? '',
    backlit: typeof r.backlit_keyboard === 'boolean' ? r.backlit_keyboard : null,
    sku: toStr(r.sku) ?? '',
  };
  return { ...base, flags: qualityFlags(base) };
}

export const laptops: Laptop[] = (rawData as Raw[]).map(normalize);

/** Human-readable list of what was cleaned, with counts. */
export const cleaningLog = [...fixCounts.entries()].map(([note, count]) => ({ note, count }));

export const listedLaptops = laptops.filter((l) => l.price !== null);
export const unlistedLaptops = laptops.filter((l) => l.price === null);
