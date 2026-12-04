export type Stock = 'yes' | 'no' | 'unknown';

export interface Flag {
  /** warn = could change the decision; info = worth knowing */
  level: 'warn' | 'info';
  text: string;
}

/** A laptop after cleaning: every field has one type and one unit. */
export interface Laptop {
  id: number;
  brand: string;
  model: string;
  name: string;
  /** Listed price in ₹. null = missing/₹0 → not recommendable. */
  price: number | null;
  ramGb: number | null;
  storageGb: number | null;
  weightKg: number | null;
  batteryHrs: number | null;
  rating: number | null;
  reviewCount: number;
  review: string;
  stock: Stock;
  cpu: string | null;
  gpu: string;
  screenIn: number | null;
  refreshHz: number | null;
  os: string;
  ports: string | null;
  warrantyMonths: number | null;
  releaseYear: number | null;
  seller: string;
  discountPct: number | null;
  colour: string;
  backlit: boolean | null;
  sku: string;
  /** Data-quality problems a buyer should know about. */
  flags: Flag[];
}

export type UseCase = 'study' | 'coding' | 'gaming' | 'travel';

export type Dim =
  | 'speed'
  | 'memory'
  | 'storage'
  | 'graphics'
  | 'battery'
  | 'portability'
  | 'screen'
  | 'trust'
  | 'value';
