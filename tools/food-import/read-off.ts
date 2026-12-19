/**
 * Streams Open Food Facts exports one product at a time, so the multi-GB files
 * never have to fit in memory. Supports the tab-separated CSV export and the JSONL export,
 * plain or gzipped (picked by file name).
 */
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { createGunzip } from 'node:zlib';

import type { OffProduct } from './normalize.ts';

const NUTRIENT_COLUMNS = [
  'energy-kcal_100g',
  'energy-kj_100g',
  'energy_100g',
  'proteins_100g',
  'carbohydrates_100g',
  'fat_100g',
];

function lines(path: string) {
  const raw = createReadStream(path);
  const input = path.endsWith('.gz') ? raw.pipe(createGunzip()) : raw;
  return createInterface({ input, crlfDelay: Infinity });
}

/** Maps one row of the OFF CSV export (already split on tabs) to an OffProduct. */
export function productFromCsv(header: string[], cells: string[]): OffProduct {
  const get = (col: string) => {
    const i = header.indexOf(col);
    return i >= 0 ? cells[i] || undefined : undefined;
  };
  const nutriments: Record<string, string | undefined> = {};
  for (const col of NUTRIENT_COLUMNS) nutriments[col] = get(col);
  const lastModified = Number(get('last_modified_t'));
  return {
    code: get('code'),
    product_name: get('product_name'),
    brands: get('brands'),
    countries_tags: get('countries_tags')?.split(',') ?? [],
    categories_tags: get('categories_tags')?.split(',') ?? [],
    quantity: get('quantity'),
    serving_size: get('serving_size'),
    serving_quantity: get('serving_quantity'),
    last_modified_t: Number.isFinite(lastModified) ? lastModified : undefined,
    nutriments,
  };
}

export async function* readOffProducts(path: string): AsyncGenerator<OffProduct> {
  const isCsv = /\.csv(\.gz)?$/.test(path);
  let header: string[] | null = null;
  for await (const line of lines(path)) {
    if (!line) continue;
    if (isCsv) {
      const cells = line.split('\t');
      if (!header) {
        header = cells;
        continue;
      }
      yield productFromCsv(header, cells);
    } else {
      try {
        yield JSON.parse(line) as OffProduct;
      } catch {
        // Skip a malformed line rather than abort a multi-hour import.
      }
    }
  }
}
