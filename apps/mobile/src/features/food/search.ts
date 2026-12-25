import { foldForSearch } from '@oevbody/core/food/fold';
import type { Macros } from '@oevbody/core/food/macros';
import type { SQLiteDatabase } from 'expo-sqlite';


export interface CatalogFood extends Macros {
  id: number;
  source: string;
  sourceId: string;
  name: string;
  brand: string | null;
  basis: 'g' | 'ml';
  qualityFlags: string;
}

export interface Serving {
  id: number;
  label: string;
  grams: number;
}

const FOOD_COLUMNS = `f.id, f.source, f.source_id AS sourceId, f.name, f.brand, f.basis, f.kcal,
  f.protein_g AS proteinG, f.carbs_g AS carbsG, f.fat_g AS fatG, f.quality_flags AS qualityFlags`;

/**
 * Turns what the user typed into an FTS5 query: every word must match as a prefix.
 * "jog nat" → `"jog"* "nat"*`. Returns null when there is nothing to search for.
 */
export function buildFtsQuery(input: string): string | null {
  const tokens = foldForSearch(input)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .slice(0, 8);
  if (tokens.length === 0) return null;
  return tokens.map((t) => `"${t}"*`).join(' ');
}

export async function searchFoods(db: SQLiteDatabase, input: string, limit = 50): Promise<CatalogFood[]> {
  const query = buildFtsQuery(input);
  if (!query) return [];
  return db.getAllAsync<CatalogFood>(
    `SELECT ${FOOD_COLUMNS}
     FROM food_fts JOIN food f ON f.id = food_fts.rowid
     WHERE food_fts MATCH ?
     ORDER BY bm25(food_fts, 10.0, 1.0), length(f.name)
     LIMIT ?`,
    query,
    limit,
  );
}

export async function getFood(db: SQLiteDatabase, id: number): Promise<CatalogFood | null> {
  return db.getFirstAsync<CatalogFood>(`SELECT ${FOOD_COLUMNS} FROM food f WHERE f.id = ?`, id);
}

export async function getServings(db: SQLiteDatabase, foodId: number): Promise<Serving[]> {
  return db.getAllAsync<Serving>(
    'SELECT id, label, grams FROM serving WHERE food_id = ? ORDER BY is_default DESC, grams',
    foodId,
  );
}

export async function getFoodBySource(
  db: SQLiteDatabase,
  source: string,
  sourceId: string,
): Promise<CatalogFood | null> {
  return db.getFirstAsync<CatalogFood>(
    `SELECT ${FOOD_COLUMNS} FROM food f WHERE f.source = ? AND f.source_id = ?`,
    source,
    sourceId,
  );
}

/** Stable key for a catalogue food that survives catalogue rebuilds, e.g. "off:5900000000000". */
export function catalogKey(food: Pick<CatalogFood, 'source' | 'sourceId'>): string {
  return `${food.source}:${food.sourceId}`;
}
