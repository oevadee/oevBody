import { asProfile, historyToText, planToText, type CoachProfile, type CoachRequest } from '@oevbody/core/coach/coach';
import { addDays } from '@oevbody/core/date';
import type { Macros } from '@oevbody/core/food/macros';
import { recipeTotals, type RecipeTotals, type ResolvedIngredient } from '@oevbody/core/recipes/macros';
import type { Row } from '@oevbody/core/sync/rows';

import type { Catalogue } from './catalogue';
import { present, type State } from './store';
import type { Data, Food, Recipe, SetEntry } from './types';

/** How far back the coach looks, as on the iPhone. */
const HISTORY_DAYS = 28;

const macrosOf = (row: { kcal: number; protein_g: number; carbs_g: number; fat_g: number }): Macros => ({
  kcal: row.kcal, proteinG: row.protein_g, carbsG: row.carbs_g, fatG: row.fat_g,
});
export const columnsOf = (m: Macros) => ({ kcal: m.kcal, protein_g: m.proteinG, carbs_g: m.carbsG, fat_g: m.fatG });

type Aged = { id: string; created_at: number };
const oldestFirst = (a: Aged, b: Aged) => a.created_at - b.created_at || (a.id < b.id ? -1 : 1);

const ingredientsOf = (recipe: Pick<Recipe, 'items'>, find: (key: string) => Food | undefined): ResolvedIngredient[] =>
  recipe.items.map(({ foodKey, grams }) => {
    const food = find(foodKey);
    return { foodKey, grams, name: food?.name ?? 'A food that is gone', per100: food?.per100 ?? null };
  });

export function totalsOf(recipe: Recipe, find: (key: string) => Food | undefined): { items: ResolvedIngredient[]; totals: RecipeTotals } {
  const items = ingredientsOf(recipe, find);
  return { items, totals: recipeTotals(items, recipe.totalGrams, recipe.servings) };
}

/** The rows of the account and the catalogue, in the shape that the pages use. */
export function deriveData(tables: State['tables'], catalogue: Catalogue): Data {
  const customs = present(tables, 'foods').sort(oldestFirst).reverse().map((row: Row<'foods'>): Food => ({
    key: `user:${row.id}`, kind: 'custom', name: row.name, brand: row.brand, basis: row.basis, per100: macrosOf(row), servings: [],
  }));
  const customByKey = new Map(customs.map((food) => [food.key, food]));
  const findIngredient = (key: string) => customByKey.get(key) ?? catalogue.get(key);

  const recipes = present(tables, 'recipes').sort(oldestFirst).reverse().map((row): Recipe => ({
    id: row.id, name: row.name, totalGrams: row.total_grams, servings: row.servings, items: row.items,
  }));
  const recipeFoods = recipes.map((recipe): Food => {
    const { totals } = totalsOf(recipe, findIngredient);
    return {
      key: `recipe:${recipe.id}`, kind: 'recipe', name: recipe.name, brand: null, basis: 'g', per100: totals.per100,
      servings: [{ label: '1 serving', grams: totals.servingGrams }],
    };
  });
  const recipeByKey = new Map(recipeFoods.map((food) => [food.key, food]));

  const setsOf = new Map<string, SetEntry[]>();
  for (const row of present(tables, 'sets').sort(oldestFirst)) {
    const list = setsOf.get(row.workout_id) ?? [];
    list.push({ id: row.id, exercise: row.exercise, reps: row.reps, weightKg: row.weight_kg });
    setsOf.set(row.workout_id, list);
  }
  const targets = present(tables, 'targets').sort((a, b) => (a.id < b.id ? 1 : -1));
  const profile = present(tables, 'coach_profiles')[0]?.profile;

  return {
    ownFoods: [...recipeFoods, ...customs],
    recipes,
    entries: present(tables, 'meals').sort(oldestFirst).map((row) => ({
      id: row.id, date: row.date, meal: row.meal, foodKey: row.food_key, name: row.name, grams: row.grams, unit: row.unit,
      createdAt: row.created_at, ...macrosOf(row),
    })),
    plan: Object.fromEntries(present(tables, 'plan_days').map(({ id, title, exercises }) => [Number(id), { title, exercises }])),
    workouts: present(tables, 'workouts')
      .sort((a, b) => (a.date === b.date ? oldestFirst(b, a) : a.date < b.date ? 1 : -1))
      .map((row) => ({
        id: row.id, date: row.date, title: row.title, weekday: row.weekday, finished: row.finished_at !== null, createdAt: row.created_at,
        sets: setsOf.get(row.id) ?? [],
      })),
    profile: asProfile(profile),
    findFood: (key) => recipeByKey.get(key) ?? findIngredient(key),
    targetOn: (date) => {
      const row = targets.find((t) => t.id <= date);
      return row ? macrosOf(row) : null;
    },
  };
}

/** What the coach gets to read: the person, the plan and the last four weeks. */
export function coachRequest(data: Pick<Data, 'plan' | 'workouts'>, profile: CoachProfile, request: string, today: string): CoachRequest {
  const since = addDays(today, -HISTORY_DAYS);
  return {
    ...profile,
    today,
    currentPlan: planToText(Object.entries(data.plan).map(([weekday, day]) => ({ weekday: Number(weekday), ...day! }))),
    history: historyToText(data.workouts.filter((w) => w.date >= since).reverse()),
    request: request.trim(),
  };
}
