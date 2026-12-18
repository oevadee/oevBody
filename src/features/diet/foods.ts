/** Looks up and searches everything that can be logged: catalogue foods, custom foods and recipes. */
import { desc, eq } from 'drizzle-orm';
import type { SQLiteDatabase } from 'expo-sqlite';

import { userDb } from '@/db/user/client';
import { customFood } from '@/db/user/schema';
import { foldForSearch } from '@/features/food/fold';
import type { Macros } from '@/features/food/macros';
import { catalogKey, getFoodBySource, getServings, searchFoods } from '@/features/food/search';

import { customFoodKey, parseFoodKey } from './food-ref';

export interface LoggableFood {
  key: string;
  kind: 'catalog' | 'custom' | 'recipe';
  name: string;
  brand: string | null;
  basis: 'g' | 'ml';
  per100: Macros;
  servings: { label: string; grams: number }[];
  qualityFlags: string;
  recipeId: number | null;
}

export interface FoodHit {
  key: string;
  kind: LoggableFood['kind'];
  name: string;
  subtitle: string;
}

const macrosOf = (m: Macros): Macros => ({ kcal: m.kcal, proteinG: m.proteinG, carbsG: m.carbsG, fatG: m.fatG });
const round = (n: number) => Math.round(n);

export async function resolveFood(foodsDb: SQLiteDatabase, key: string): Promise<LoggableFood | null> {
  const ref = parseFoodKey(key);
  if (!ref) return null;

  if (ref.kind === 'custom') {
    const [f] = await userDb.select().from(customFood).where(eq(customFood.id, ref.id));
    if (!f) return null;
    return { key, kind: 'custom', name: f.name, brand: f.brand, basis: f.basis, per100: macrosOf(f), servings: [], qualityFlags: '', recipeId: null };
  }

  if (ref.kind === 'recipe') {
    // TODO(recipes): resolve saved recipes here (kind 'recipe', recipeId set).
    return null;
  }

  const f = await getFoodBySource(foodsDb, ref.source, ref.sourceId);
  if (!f) return null;
  const servings = await getServings(foodsDb, f.id);
  return {
    key,
    kind: 'catalog',
    name: f.name,
    brand: f.brand,
    basis: f.basis,
    per100: macrosOf(f),
    servings: servings.map((s) => ({ label: s.label, grams: s.grams })),
    qualityFlags: f.qualityFlags,
    recipeId: null,
  };
}

function matchesAll(text: string, tokens: string[]): boolean {
  const folded = foldForSearch(text);
  return tokens.every((t) => folded.includes(t));
}

/** Custom foods first, then the catalogue. An empty query lists all custom foods. */
export async function searchLoggable(
  foodsDb: SQLiteDatabase,
  query: string,
  { includeRecipes = true }: { includeRecipes?: boolean } = {},
): Promise<FoodHit[]> {
  const tokens = foldForSearch(query).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

  const [customs, catalog] = await Promise.all([
    userDb.select().from(customFood).orderBy(desc(customFood.createdAt)),
    tokens.length ? searchFoods(foodsDb, query) : Promise.resolve([]),
  ]);

  const hits: FoodHit[] = [];
  // TODO(recipes): when includeRecipes, add matching recipes first (key: recipeKey(id)).
  void includeRecipes;
  for (const f of customs) {
    if (matchesAll(`${f.name} ${f.brand ?? ''}`, tokens)) {
      const parts = ['My food', f.brand, `${round(f.kcal)} kcal / 100 ${f.basis}`].filter(Boolean);
      hits.push({ key: customFoodKey(f.id), kind: 'custom', name: f.name, subtitle: parts.join(' · ') });
    }
  }
  for (const f of catalog) {
    hits.push({
      key: catalogKey(f),
      kind: 'catalog',
      name: f.name,
      subtitle: [f.brand, `${round(f.kcal)} kcal / 100 ${f.basis}`].filter(Boolean).join(' · '),
    });
  }
  return hits;
}
