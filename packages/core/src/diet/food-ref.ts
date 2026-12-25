/**
 * Every loggable thing has a string key:
 *   "<source>:<sourceId>"  a catalogue food in foods.db, e.g. "off:5900000000000", "sample:banan"
 *   "user:<id>"            a custom food in user.db
 *   "recipe:<id>"          a saved recipe in user.db
 */
export type FoodRef =
  | { kind: 'catalog'; source: string; sourceId: string }
  | { kind: 'custom'; id: number }
  | { kind: 'recipe'; id: number };

export function parseFoodKey(key: string): FoodRef | null {
  const i = key.indexOf(':');
  if (i <= 0 || i === key.length - 1) return null;
  const prefix = key.slice(0, i);
  const rest = key.slice(i + 1);
  if (prefix === 'user' || prefix === 'recipe') {
    const id = Number(rest);
    if (!Number.isInteger(id) || id <= 0) return null;
    return prefix === 'user' ? { kind: 'custom', id } : { kind: 'recipe', id };
  }
  return { kind: 'catalog', source: prefix, sourceId: rest };
}

export const customFoodKey = (id: number) => `user:${id}`;
export const recipeKey = (id: number) => `recipe:${id}`;
