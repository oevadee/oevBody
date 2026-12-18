import type { CustomFoodForm } from './custom-food';

/**
 * A gentle hint when the entered calories don't match protein, carbs and fat (4/4/9 kcal per g),
 * which usually means a typo. Returns null when it matches or fields are incomplete.
 */
export function kcalFromMacrosHint(form: Pick<CustomFoodForm, 'kcal' | 'proteinG' | 'carbsG' | 'fatG'>): string | null {
  const n = (s: string) => Number(s.replace(',', '.'));
  const [kcal, p, c, f] = [n(form.kcal), n(form.proteinG), n(form.carbsG), n(form.fatG)];
  if ([form.kcal, form.proteinG, form.carbsG, form.fatG].some((s) => s.trim() === '')) return null;
  if (![kcal, p, c, f].every(Number.isFinite)) return null;
  const expected = Math.round(4 * p + 4 * c + 9 * f);
  if (expected === 0 || Math.abs(kcal - expected) / expected <= 0.2) return null;
  return `Protein, carbs and fat add up to about ${expected} kcal. Check the label for a typo.`;
}
