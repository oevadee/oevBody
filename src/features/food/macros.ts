/** Calories and macros. Catalogue values are per 100 g (or 100 ml). */
export interface Macros {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export const ZERO_MACROS: Macros = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Macros for an amount in grams (or ml for liquids), from per-100 values. */
export function macrosForAmount(per100: Macros, amount: number): Macros {
  if (!Number.isFinite(amount) || amount <= 0) return ZERO_MACROS;
  const f = amount / 100;
  return {
    kcal: Math.round(per100.kcal * f),
    proteinG: round1(per100.proteinG * f),
    carbsG: round1(per100.carbsG * f),
    fatG: round1(per100.fatG * f),
  };
}

export function sumMacros(items: readonly Macros[]): Macros {
  const total = items.reduce(
    (acc, m) => ({
      kcal: acc.kcal + m.kcal,
      proteinG: acc.proteinG + m.proteinG,
      carbsG: acc.carbsG + m.carbsG,
      fatG: acc.fatG + m.fatG,
    }),
    ZERO_MACROS,
  );
  return {
    kcal: Math.round(total.kcal),
    proteinG: round1(total.proteinG),
    carbsG: round1(total.carbsG),
    fatG: round1(total.fatG),
  };
}
