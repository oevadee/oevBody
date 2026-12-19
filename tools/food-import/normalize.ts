/**
 * Turns raw Open Food Facts (OFF) product records into clean catalogue rows.
 * Pure functions only, so they can be unit-tested without any files.
 *
 * OFF field reference: https://openfoodfacts.github.io/openfoodfacts-server/api/
 */

export type Basis = 'g' | 'ml';

export interface FoodRow {
  source: 'off' | 'sample';
  sourceId: string;
  barcode: string | null;
  name: string;
  brand: string | null;
  basis: Basis;
  /** Per 100 g or 100 ml. */
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  /** Comma-separated warnings, e.g. "kcal_mismatch". Empty string when clean. */
  qualityFlags: string;
  /** Unix seconds; used to pick the newest record when deduplicating. */
  updatedAt: number;
  serving: { label: string; grams: number } | null;
}

/** The subset of an OFF product we read. Everything is optional in the dump. */
export interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_pl?: string;
  generic_name_pl?: string;
  brands?: string;
  countries_tags?: string[];
  categories_tags?: string[];
  quantity?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  last_modified_t?: number;
  nutriments?: Record<string, number | string | undefined>;
}

const KJ_PER_KCAL = 4.184;
/** Allowed relative gap between stated kcal and 4P + 4C + 9F before flagging. */
const KCAL_TOLERANCE = 0.2;

/** Checks the GS1 check digit of an 8, 12, 13 or 14 digit code. */
export function hasValidCheckDigit(digits: string): boolean {
  if (!/^\d+$/.test(digits) || ![8, 12, 13, 14].includes(digits.length)) return false;
  const body = digits.slice(0, -1);
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    // Weights alternate 3,1,3,1… starting from the digit next to the check digit.
    const fromRight = body.length - 1 - i;
    sum += Number(body[i]) * (fromRight % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10 === Number(digits.at(-1));
}

/**
 * Normalises a barcode so the same product always gets the same key:
 * UPC-A (12) becomes EAN-13 with a leading zero; GTIN-14 with a leading zero becomes EAN-13.
 * Returns null for anything that isn't a valid EAN-8, UPC-A, EAN-13 or GTIN-14.
 */
export function normalizeBarcode(code: string | undefined): string | null {
  if (!code) return null;
  let digits = code.replace(/\D/g, '');
  if (!hasValidCheckDigit(digits)) return null;
  if (digits.length === 12) digits = `0${digits}`;
  if (digits.length === 14 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

function num(value: number | string | undefined): number | null {
  if (value === undefined || value === null || value === '') return null;
  const n = typeof value === 'number' ? value : Number(String(value).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function round(n: number, digits = 1): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

const LIQUID_UNIT = /\d\s*(ml|cl|dl|l)\b/i;
const SOLID_UNIT = /\d\s*(g|kg|mg)\b/i;
/** Beverage categories that are not liquids people log by volume. */
const NOT_POURED = ['en:coffees', 'en:teas', 'en:instant-beverages', 'en:beverage-preparations'];

/**
 * "500 ml", "1 l", "0,5L" → ml. A product with no unit in its quantity is still ml when
 * OFF files it under beverages (cola, beer, juice), unless it is ground coffee, tea or a powder.
 */
export function detectBasis(quantity: string | undefined, categoriesTags: string[] = []): Basis {
  if (quantity && LIQUID_UNIT.test(quantity)) return 'ml';
  if (quantity && SOLID_UNIT.test(quantity)) return 'g';
  const isBeverage = categoriesTags.includes('en:beverages');
  const notPoured = categoriesTags.some((c) => NOT_POURED.includes(c));
  return isBeverage && !notPoured ? 'ml' : 'g';
}

const ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };

/** OFF names sometimes carry HTML entities ("&quot;Tyskie&quot;"); decode them and tidy spaces. */
export function cleanText(text: string): string {
  return text
    .replace(/&(#\d+|#x[\da-f]+|[a-z]+);/gi, (match, code: string) => {
      if (code[0] === '#') {
        const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
        return Number.isFinite(n) && n > 0 ? String.fromCodePoint(n) : match;
      }
      return ENTITIES[code.toLowerCase()] ?? match;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

export function isPolish(product: OffProduct): boolean {
  return product.countries_tags?.includes('en:poland') ?? false;
}

/**
 * Converts one OFF product into a FoodRow, or returns null when it can't be used:
 * not sold in Poland, no valid barcode, no name, or missing / impossible macros.
 */
export function fromOffProduct(product: OffProduct): FoodRow | null {
  if (!isPolish(product)) return null;
  const barcode = normalizeBarcode(product.code);
  if (!barcode) return null;

  const name = cleanText(product.product_name_pl || product.product_name || product.generic_name_pl || '');
  if (!name) return null;

  const n = product.nutriments ?? {};
  const proteinG = num(n.proteins_100g);
  const carbsG = num(n.carbohydrates_100g);
  const fatG = num(n.fat_100g);
  if (proteinG === null || carbsG === null || fatG === null) return null;

  let kcal = num(n['energy-kcal_100g']);
  if (kcal === null) {
    const kj = num(n['energy-kj_100g']) ?? num(n.energy_100g);
    if (kj !== null) kcal = kj / KJ_PER_KCAL;
  }
  if (kcal === null) return null;

  // Physically impossible values: drop the row.
  const macros = [proteinG, carbsG, fatG];
  if (macros.some((m) => m < 0 || m > 100)) return null;
  if (proteinG + carbsG + fatG > 105) return null;
  if (kcal < 0 || kcal > 950) return null;

  const flags: string[] = [];
  const expected = 4 * proteinG + 4 * carbsG + 9 * fatG;
  if (expected > 0 && Math.abs(kcal - expected) / expected > KCAL_TOLERANCE) {
    flags.push('kcal_mismatch');
  }

  const brand = cleanText(product.brands?.split(',')[0] ?? '') || null;
  const servingGrams = num(product.serving_quantity);
  const serving =
    servingGrams && servingGrams > 0 && servingGrams < 5000
      ? { label: product.serving_size?.trim() || `${round(servingGrams, 0)} g`, grams: servingGrams }
      : null;

  return {
    source: 'off',
    sourceId: barcode,
    barcode,
    name,
    brand,
    basis: detectBasis(product.quantity, product.categories_tags),
    kcal: round(kcal),
    proteinG: round(proteinG),
    carbsG: round(carbsG),
    fatG: round(fatG),
    qualityFlags: flags.join(','),
    updatedAt: product.last_modified_t ?? 0,
    serving,
  };
}

function completeness(row: FoodRow): number {
  return (row.brand ? 1 : 0) + (row.serving ? 1 : 0) + (row.qualityFlags ? 0 : 2);
}

/** Keeps one row per barcode: the most recently modified, then the most complete. */
export function dedupeByBarcode(rows: Iterable<FoodRow>): FoodRow[] {
  const best = new Map<string, FoodRow>();
  for (const row of rows) {
    const key = row.barcode ?? `${row.source}:${row.sourceId}`;
    const current = best.get(key);
    if (
      !current ||
      row.updatedAt > current.updatedAt ||
      (row.updatedAt === current.updatedAt && completeness(row) > completeness(current))
    ) {
      best.set(key, row);
    }
  }
  return [...best.values()];
}
