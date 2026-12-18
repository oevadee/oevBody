import { foldForSearch } from '@/features/food/fold';
import { ZERO_MACROS, type Macros } from '@/features/food/macros';

/** One ingredient with its per-100 values resolved (null when the food is gone from the catalogue). */
export interface ResolvedIngredient {
  foodKey: string;
  grams: number;
  name: string;
  per100: Macros | null;
}

export interface RecipeTotals {
  /** Macros for the whole dish. */
  total: Macros;
  perServing: Macros;
  /** Per 100 g of the finished dish (uses totalGrams, so cooking water loss is accounted for). */
  per100: Macros;
  /** Grams in one serving of the finished dish. */
  servingGrams: number;
  /** Ingredients whose food could not be found; they count as zero. */
  missing: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Scales whole-dish macros by a factor, rounding like the rest of the app. */
function scale(m: Macros, f: number): Macros {
  if (!Number.isFinite(f) || f <= 0) return ZERO_MACROS;
  return {
    kcal: Math.round(m.kcal * f),
    proteinG: round1(m.proteinG * f),
    carbsG: round1(m.carbsG * f),
    fatG: round1(m.fatG * f),
  };
}

/** Raw weight of all ingredients, the default for the finished dish weight. */
export function ingredientGrams(items: readonly { grams: number }[]): number {
  return round1(items.reduce((acc, i) => acc + (Number.isFinite(i.grams) && i.grams > 0 ? i.grams : 0), 0));
}

/**
 * Totals for a recipe. Sums unrounded ingredient macros so many small items don't
 * accumulate rounding error, then rounds once per output.
 */
export function recipeTotals(
  items: readonly ResolvedIngredient[],
  totalGrams: number,
  servings: number,
): RecipeTotals {
  const raw = items.map((i) => (i.per100 ? macrosForAmountRaw(i.per100, i.grams) : ZERO_MACROS));
  const sum = raw.reduce(
    (acc, m) => ({
      kcal: acc.kcal + m.kcal,
      proteinG: acc.proteinG + m.proteinG,
      carbsG: acc.carbsG + m.carbsG,
      fatG: acc.fatG + m.fatG,
    }),
    ZERO_MACROS,
  );
  const s = Number.isFinite(servings) && servings > 0 ? servings : 1;
  const weight = Number.isFinite(totalGrams) && totalGrams > 0 ? totalGrams : ingredientGrams(items);
  return {
    total: scale(sum, 1),
    perServing: scale(sum, 1 / s),
    per100: weight > 0 ? scale(sum, 100 / weight) : ZERO_MACROS,
    servingGrams: round1(weight / s),
    missing: items.filter((i) => !i.per100).length,
  };
}

function macrosForAmountRaw(per100: Macros, grams: number): Macros {
  if (!Number.isFinite(grams) || grams <= 0) return ZERO_MACROS;
  const f = grams / 100;
  return { kcal: per100.kcal * f, proteinG: per100.proteinG * f, carbsG: per100.carbsG * f, fatG: per100.fatG * f };
}

/** True when every word typed is a prefix of some word in the name ("owsi mal" → "Owsianka malinowa"). */
export function recipeMatches(name: string, query: string): boolean {
  const words = foldForSearch(name).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const tokens = foldForSearch(query).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (tokens.length === 0) return false;
  return tokens.every((t) => words.some((w) => w.startsWith(t)));
}
