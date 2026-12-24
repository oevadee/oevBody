import { foldForSearch } from '@/features/food/fold';

import type { Food } from './types';

/** As `catalogue.ts` beside vite.config.ts writes it. */
type Packed = [
  key: string, name: string, brand: string, basis: 'g' | 'ml', kcal: number, protein: number, carbs: number, fat: number, flags: string,
  servings: [label: string, grams: number][],
];
type Indexed = { food: Food; name: string; words: string };

export type Catalogue = { get: (key: string) => Food | undefined; search: (query: string, limit?: number) => Food[] };

const wordsOf = (text: string) => foldForSearch(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** " maslo ekstra", so that " mas" finds a word by its start. */
const joined = (text: string) => ` ${wordsOf(text).join(' ')}`;

export const EMPTY_CATALOGUE: Catalogue = { get: () => undefined, search: () => [] };

export function makeCatalogue(packed: Packed[]): Catalogue {
  const all: Indexed[] = packed.map(([key, name, brand, basis, kcal, proteinG, carbsG, fatG, flags, servings]) => ({
    food: {
      key, kind: 'catalog', name, brand: brand || null, basis, per100: { kcal, proteinG, carbsG, fatG }, flags,
      servings: servings.map(([label, grams]) => ({ label, grams })),
    },
    name: joined(name),
    words: joined(`${name} ${brand}`),
  }));
  const byKey = new Map(all.map(({ food }) => [food.key, food]));

  return {
    get: (key) => byKey.get(key),
    /** Every word must start a word of the name or brand. What fits the name best comes first. */
    search: (query, limit = 50) => {
      const typed = wordsOf(query);
      if (typed.length === 0) return [];
      const whole = ` ${typed.join(' ')}`;
      const score = ({ name }: Indexed) =>
        (name === whole ? 0 : name.startsWith(`${whole} `) ? 100 : typed.every((word) => name.includes(` ${word}`)) ? 200 : 300) +
        Math.min(name.length, 99);
      return all
        .filter(({ words }) => typed.every((word) => words.includes(` ${word}`)))
        .map((item) => ({ item, score: score(item) }))
        .sort((a, b) => a.score - b.score)
        .slice(0, limit)
        .map(({ item }) => item.food);
    },
  };
}

/** Whether every word that was typed starts a word of `text`. Nothing typed fits everything. */
export function matches(text: string, query: string): boolean {
  const words = joined(text);
  return wordsOf(query).every((word) => words.includes(` ${word}`));
}

export async function loadCatalogue(): Promise<Catalogue> {
  const response = await fetch('/catalogue.json');
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return makeCatalogue(await response.json());
}
