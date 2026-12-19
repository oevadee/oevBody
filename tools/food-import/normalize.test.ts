// Run with: npm run test:tools   (Node's built-in test runner)
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';

import { writeFoodDb } from './build-db.ts';
import {
  cleanText,
  dedupeByBarcode,
  detectBasis,
  fromOffProduct,
  normalizeBarcode,
  type FoodRow,
  type OffProduct,
} from './normalize.ts';
import { productFromCsv } from './read-off.ts';

// Made-up test products; barcodes are valid check-digit test values, not real products.
const base: OffProduct = {
  code: '5901234123457',
  product_name: 'Jogurt naturalny',
  brands: 'Testowa Mleczarnia, Inna',
  countries_tags: ['en:poland'],
  quantity: '400 g',
  serving_size: '1 kubek (150 g)',
  serving_quantity: 150,
  last_modified_t: 1_700_000_000,
  nutriments: { 'energy-kcal_100g': 60, proteins_100g: 4.3, carbohydrates_100g: 6, fat_100g: 2 },
};

describe('normalizeBarcode', () => {
  it('accepts a valid EAN-13', () => assert.equal(normalizeBarcode('5901234123457'), '5901234123457'));
  it('pads UPC-A to EAN-13', () => assert.equal(normalizeBarcode('036000291452'), '0036000291452'));
  it('accepts EAN-8', () => assert.equal(normalizeBarcode('96385074'), '96385074'));
  it('rejects a bad check digit', () => assert.equal(normalizeBarcode('5901234123458'), null));
  it('rejects junk', () => {
    assert.equal(normalizeBarcode('abc'), null);
    assert.equal(normalizeBarcode(undefined), null);
  });
});

describe('detectBasis', () => {
  it('detects liquids', () => {
    assert.equal(detectBasis('500 ml'), 'ml');
    assert.equal(detectBasis('1 L'), 'ml');
    assert.equal(detectBasis('0,5l'), 'ml');
  });
  it('defaults to grams', () => {
    assert.equal(detectBasis('400 g'), 'g');
    assert.equal(detectBasis(undefined), 'g');
  });
  it('treats beverages with no unit as ml, but not coffee or powders', () => {
    assert.equal(detectBasis(undefined, ['en:beverages', 'en:sodas']), 'ml');
    assert.equal(detectBasis('', ['en:beverages', 'en:beers']), 'ml');
    assert.equal(detectBasis(undefined, ['en:beverages', 'en:coffees']), 'g');
    assert.equal(detectBasis('250 g', ['en:beverages']), 'g');
  });
});

describe('fromOffProduct', () => {
  it('maps a clean Polish product', () => {
    const row = fromOffProduct(base);
    assert.ok(row);
    assert.equal(row.name, 'Jogurt naturalny');
    assert.equal(row.brand, 'Testowa Mleczarnia');
    assert.equal(row.kcal, 60);
    assert.equal(row.qualityFlags, '');
    assert.deepEqual(row.serving, { label: '1 kubek (150 g)', grams: 150 });
  });

  it('prefers the Polish name', () => {
    assert.equal(fromOffProduct({ ...base, product_name_pl: 'Jogurt PL' })?.name, 'Jogurt PL');
  });

  it('skips products not sold in Poland', () => {
    assert.equal(fromOffProduct({ ...base, countries_tags: ['en:france'] }), null);
  });

  it('skips products with missing macros or barcode', () => {
    assert.equal(fromOffProduct({ ...base, nutriments: { 'energy-kcal_100g': 60 } }), null);
    assert.equal(fromOffProduct({ ...base, code: '123' }), null);
  });

  it('derives kcal from kJ when kcal is missing', () => {
    const row = fromOffProduct({
      ...base,
      nutriments: { 'energy-kj_100g': 251, proteins_100g: 4.3, carbohydrates_100g: 6, fat_100g: 2 },
    });
    assert.equal(row?.kcal, 60);
  });

  it('drops impossible values', () => {
    const n = { 'energy-kcal_100g': 60, proteins_100g: 4.3, carbohydrates_100g: 120, fat_100g: 2 };
    assert.equal(fromOffProduct({ ...base, nutriments: n }), null);
  });

  it('flags calories that disagree with macros by more than 20%', () => {
    const n = { 'energy-kcal_100g': 200, proteins_100g: 4.3, carbohydrates_100g: 6, fat_100g: 2 };
    assert.equal(fromOffProduct({ ...base, nutriments: n })?.qualityFlags, 'kcal_mismatch');
  });
});

describe('dedupeByBarcode', () => {
  it('keeps the newest record per barcode', () => {
    const older = fromOffProduct({ ...base, product_name: 'Old', last_modified_t: 1 }) as FoodRow;
    const newer = fromOffProduct({ ...base, product_name: 'New', last_modified_t: 2 }) as FoodRow;
    const upc = fromOffProduct({ ...base, code: '036000291452' }) as FoodRow;
    const result = dedupeByBarcode([older, newer, upc]);
    assert.equal(result.length, 2);
    assert.equal(result.find((r) => r.barcode === base.code)?.name, 'New');
  });
});

describe('productFromCsv', () => {
  it('reads the tab-separated export columns', () => {
    const header = ['code', 'product_name', 'countries_tags', 'energy-kcal_100g', 'proteins_100g', 'carbohydrates_100g', 'fat_100g', 'last_modified_t'];
    const cells = ['5901234123457', 'Twaróg', 'en:germany,en:poland', '133', '18.7', '3.7', '4.7', '1700000000'];
    const row = fromOffProduct(productFromCsv(header, cells));
    assert.equal(row?.name, 'Twaróg');
    assert.equal(row?.proteinG, 18.7);
  });
});

describe('writeFoodDb', () => {
  it('builds a searchable catalogue with folded Polish text', () => {
    const dir = mkdtempSync(join(tmpdir(), 'foods-'));
    try {
      const path = join(dir, 'foods.db');
      const row = fromOffProduct({ ...base, product_name: 'Masło ekstra' }) as FoodRow;
      writeFoodDb(path, [row], { version: 'test', sources: 'off' });
      const db = new DatabaseSync(path, { readOnly: true });
      const hits = db
        .prepare(`SELECT f.name FROM food_fts JOIN food f ON f.id = food_fts.rowid WHERE food_fts MATCH '"maslo"*'`)
        .all();
      const servings = db.prepare('SELECT grams FROM serving').all();
      db.close();
      assert.deepEqual(hits.map((h) => h.name), ['Masło ekstra']);
      assert.deepEqual(servings.map((s) => s.grams), [150]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('cleanText', () => {
  it('decodes HTML entities and tidies spaces', () => {
    assert.equal(cleanText('Bier &quot;Tyskie&quot;'), 'Bier "Tyskie"');
    assert.equal(cleanText('M&amp;M&#39;s  '), "M&M's");
    assert.equal(cleanText('Żywiec  bezalkoholowy'), 'Żywiec bezalkoholowy');
  });
});
