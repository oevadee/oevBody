export interface RecipeDraft {
  name: string;
  /** Finished dish weight in grams. */
  totalGrams: number;
  servings: number;
  items: { foodKey: string; grams: number }[];
}

/** Problems that stop a draft from being saved, in display order. Empty when valid. */
export function validateRecipe(d: RecipeDraft): string[] {
  const errors: string[] = [];
  if (!d.name.trim()) errors.push('Give the recipe a name.');
  if (d.items.length === 0) errors.push('Add at least one ingredient.');
  if (d.items.some((i) => !Number.isFinite(i.grams) || i.grams <= 0)) errors.push('Every ingredient needs an amount above 0 g.');
  if (!Number.isFinite(d.totalGrams) || d.totalGrams <= 0) errors.push('Finished weight must be above 0 g.');
  if (!Number.isFinite(d.servings) || d.servings <= 0) errors.push('Servings must be above 0.');
  return errors;
}
