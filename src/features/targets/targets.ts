import type { Macros } from '@/features/food/macros';

/** kcal per gram of each macro (Atwater factors). */
export const KCAL_PER_G = { proteinG: 4, carbsG: 4, fatG: 9 } as const;

export type MacroKey = keyof Macros;

export interface TargetProgress {
  key: MacroKey;
  eaten: number;
  target: number;
  /** eaten / target, 0 when there is no target. Can go above 1. */
  ratio: number;
  /** target - eaten; negative when over. */
  remaining: number;
}

const KEYS: readonly MacroKey[] = ['kcal', 'proteinG', 'carbsG', 'fatG'];

/** Progress for each of kcal, protein, carbs and fat against a target. */
export function progressAgainst(eaten: Macros, target: Macros): TargetProgress[] {
  return KEYS.map((key) => {
    const t = target[key];
    const e = eaten[key];
    return {
      key,
      eaten: e,
      target: t,
      ratio: t > 0 ? e / t : 0,
      remaining: Math.round((t - e) * 10) / 10,
    };
  });
}

/** Calories implied by grams of protein, carbs and fat. */
export function kcalFromMacros(m: Pick<Macros, 'proteinG' | 'carbsG' | 'fatG'>): number {
  return Math.round(m.proteinG * KCAL_PER_G.proteinG + m.carbsG * KCAL_PER_G.carbsG + m.fatG * KCAL_PER_G.fatG);
}

export type TargetForm = Record<MacroKey, string>;

/** Parses form text (accepts "," as decimal separator). Returns errors per field when invalid. */
export function parseTargetForm(
  form: TargetForm,
): { ok: true; value: Macros } | { ok: false; errors: Partial<Record<MacroKey, string>> } {
  const errors: Partial<Record<MacroKey, string>> = {};
  const value = { ...ZERO } as Macros;
  for (const key of KEYS) {
    const raw = form[key].trim().replace(',', '.');
    const n = Number(raw);
    if (raw === '' || !Number.isFinite(n)) errors[key] = 'Enter a number';
    else if (n < 0) errors[key] = 'Can’t be negative';
    else if (key === 'kcal' && n === 0) errors[key] = 'Must be above 0';
    else if (n > (key === 'kcal' ? 20000 : 2000)) errors[key] = 'Too high';
    else value[key] = key === 'kcal' ? Math.round(n) : Math.round(n * 10) / 10;
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}

const ZERO: Macros = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };

export function targetToForm(t: Macros | undefined): TargetForm {
  if (!t) return { kcal: '', proteinG: '', carbsG: '', fatG: '' };
  return { kcal: String(t.kcal), proteinG: String(t.proteinG), carbsG: String(t.carbsG), fatG: String(t.fatG) };
}
