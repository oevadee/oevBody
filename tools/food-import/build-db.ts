/**
 * Writes the read-only food catalogue (foods.db) that ships inside the app.
 */
import { existsSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

import { foldForSearch } from '../../apps/mobile/src/features/food/fold.ts';
import type { FoodRow } from './normalize.ts';

const SCHEMA = `
CREATE TABLE food (
  id INTEGER PRIMARY KEY,
  source TEXT NOT NULL,
  source_id TEXT NOT NULL,
  barcode TEXT,
  name TEXT NOT NULL,
  brand TEXT,
  basis TEXT NOT NULL CHECK (basis IN ('g', 'ml')),
  kcal REAL NOT NULL,
  protein_g REAL NOT NULL,
  carbs_g REAL NOT NULL,
  fat_g REAL NOT NULL,
  quality_flags TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL DEFAULT 0,
  UNIQUE (source, source_id)
);
CREATE TABLE serving (
  id INTEGER PRIMARY KEY,
  food_id INTEGER NOT NULL REFERENCES food(id),
  label TEXT NOT NULL,
  grams REAL NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX serving_food_idx ON serving(food_id);
-- Folded copies of name and brand; rowid = food.id.
CREATE VIRTUAL TABLE food_fts USING fts5(name, brand, tokenize = 'unicode61 remove_diacritics 2');
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`;

export interface BuildMeta {
  version: string;
  sources: string;
}

export function writeFoodDb(path: string, rows: FoodRow[], meta: BuildMeta): void {
  if (existsSync(path)) rmSync(path);
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF;');
    db.exec(SCHEMA);
    const insertFood = db.prepare(
      `INSERT INTO food (source, source_id, barcode, name, brand, basis, kcal, protein_g, carbs_g, fat_g, quality_flags, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const insertFts = db.prepare('INSERT INTO food_fts (rowid, name, brand) VALUES (?, ?, ?)');
    const insertServing = db.prepare(
      'INSERT INTO serving (food_id, label, grams, is_default) VALUES (?, ?, ?, 1)',
    );
    const insertMeta = db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)');

    db.exec('BEGIN');
    for (const r of rows) {
      const { lastInsertRowid } = insertFood.run(
        r.source,
        r.sourceId,
        r.barcode,
        r.name,
        r.brand,
        r.basis,
        r.kcal,
        r.proteinG,
        r.carbsG,
        r.fatG,
        r.qualityFlags,
        r.updatedAt,
      );
      insertFts.run(lastInsertRowid, foldForSearch(r.name), r.brand ? foldForSearch(r.brand) : '');
      if (r.serving) insertServing.run(lastInsertRowid, r.serving.label, r.serving.grams);
    }
    insertMeta.run('version', meta.version);
    insertMeta.run('sources', meta.sources);
    insertMeta.run('food_count', String(rows.length));
    insertMeta.run(
      'licence',
      'Open Food Facts data is available under the Open Database License (ODbL) 1.0: https://opendatacommons.org/licenses/odbl/1-0/',
    );
    db.exec('COMMIT');
    db.exec("INSERT INTO food_fts (food_fts) VALUES ('optimize'); VACUUM;");
  } finally {
    db.close();
  }
}
