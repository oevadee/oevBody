/** Looks up and searches everything that can be logged: catalogue foods, custom foods and recipes. */
import { customFoodKey, parseFoodKey, recipeKey } from '@oevbody/core/diet/food-ref';
import { foldForSearch } from '@oevbody/core/food/fold';
import type { Macros } from '@oevbody/core/food/macros';
import { recipeMatches, recipeTotals, type RecipeTotals, type ResolvedIngredient } from '@oevbody/core/recipes/macros';
import { desc, eq } from 'drizzle-orm';
import type { SQLiteDatabase } from 'expo-sqlite';

import { userDb } from '@/db/user/client';
import { customFood, recipe } from '@/db/user/schema';
import { catalogKey, getFoodBySource, getServings, searchFoods } from '@/features/food/search';

import { getRecipe } from '@/features/recipes/repo';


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
    const loaded = await loadRecipeTotals(foodsDb, ref.id);
    if (!loaded) return null;
    const { name, totals } = loaded;
    return {
      key,
      kind: 'recipe',
      name,
      brand: null,
      basis: 'g',
      per100: totals.per100,
      servings: [{ label: '1 serving', grams: totals.servingGrams }],
      qualityFlags: totals.missing ? 'recipe_missing_items' : '',
      recipeId: ref.id,
    };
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
  if (includeRecipes && tokens.length) {
    const recipes = await userDb.select().from(recipe).orderBy(desc(recipe.createdAt));
    for (const r of recipes.filter((r) => recipeMatches(r.name, query))) {
      const loaded = await loadRecipeTotals(foodsDb, r.id);
      const kcal = loaded ? `${round(loaded.totals.per100.kcal)} kcal / 100 g` : null;
      hits.push({ key: recipeKey(r.id), kind: 'recipe', name: r.name, subtitle: ['Recipe', kcal].filter(Boolean).join(' · ') });
    }
  }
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

export interface LoadedRecipe {
  id: number;
  name: string;
  totalGrams: number;
  servings: number;
  items: ResolvedIngredient[];
  totals: RecipeTotals;
}

/** A saved recipe with its totals, with each ingredient resolved like any other loggable food. */
export async function loadRecipeTotals(
  foodsDb: SQLiteDatabase,
  id: number,
): Promise<LoadedRecipe | null> {
  const r = await getRecipe(id);
  if (!r) return null;
  const items = await Promise.all(
    r.items.map(async (i) => {
      // Nested recipes aren't supported; treat them as missing rather than recursing.
      const f = parseFoodKey(i.foodKey)?.kind === 'recipe' ? null : await resolveFood(foodsDb, i.foodKey);
      return { foodKey: i.foodKey, grams: i.grams, name: f?.name ?? i.foodKey, per100: f?.per100 ?? null };
    }),
  );
  const { name, totalGrams, servings } = r.recipe;
  return { id, name, totalGrams, servings, items, totals: recipeTotals(items, totalGrams, servings) };
}
