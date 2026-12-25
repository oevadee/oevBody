import type { Macros } from '../food/macros';

export interface NewCustomFood extends Macros {
  name: string;
  brand: string | null;
  basis: 'g' | 'ml';
}

export interface CustomFoodForm {
  name: string;
  brand: string;
  basis: 'g' | 'ml';
  kcal: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
}

export const EMPTY_FORM: CustomFoodForm = {
  name: '',
  brand: '',
  basis: 'g',
  kcal: '',
  proteinG: '',
  carbsG: '',
  fatG: '',
};

type NumberField = 'kcal' | 'proteinG' | 'carbsG' | 'fatG';
export type FormErrors = Partial<Record<keyof CustomFoodForm, string>>;

const parse = (s: string) => (s.trim() === '' ? Number.NaN : Number(s.replace(',', '.')));

/** Validates the "New food" form. Values are per 100 g / ml, as printed on Polish labels. */
export function validateCustomFood(
  form: CustomFoodForm,
): { ok: true; value: NewCustomFood } | { ok: false; errors: FormErrors } {
  const errors: FormErrors = {};
  const name = form.name.trim();
  if (!name) errors.name = 'Enter a name';

  const nums = {} as Record<NumberField, number>;
  for (const field of ['kcal', 'proteinG', 'carbsG', 'fatG'] as const) {
    const n = parse(form[field]);
    const max = field === 'kcal' ? 950 : 100;
    if (!Number.isFinite(n)) errors[field] = 'Required';
    else if (n < 0 || n > max) errors[field] = `0–${max}`;
    nums[field] = n;
  }
  if (!errors.proteinG && !errors.carbsG && !errors.fatG && nums.proteinG + nums.carbsG + nums.fatG > 105) {
    errors.fatG = 'Protein + carbs + fat can’t exceed 100 g';
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { name, brand: form.brand.trim() || null, basis: form.basis, ...nums } };
}
