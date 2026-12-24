import type { Macros } from '@/features/food/macros';

import type { RecipeDraft } from './draft';
import { ingredientGrams, recipeTotals, type RecipeTotals, type ResolvedIngredient } from './macros';

/** One ingredient row in the editor; grams stays a string while typing. */
export interface EditorItem {
  foodKey: string;
  name: string;
  per100: Macros | null;
  grams: string;
}

export interface EditorForm {
  name: string;
  servings: string;
  /** Finished dish weight; empty means "same as the ingredients". */
  totalGrams: string;
  items: EditorItem[];
}

export const EMPTY_RECIPE_FORM: EditorForm = { name: '', servings: '1', totalGrams: '', items: [] };

/** Parses "1,5" or "1.5"; empty or junk gives NaN. */
export function parseNumber(text: string): number {
  const t = text.trim().replace(',', '.');
  return t && /^\d*\.?\d+$|^\d+\.$/.test(t) ? Number(t) : Number.NaN;
}

function resolved(form: EditorForm): ResolvedIngredient[] {
  return form.items.map((i) => ({ foodKey: i.foodKey, name: i.name, per100: i.per100, grams: parseNumber(i.grams) }));
}

/** Weight of the ingredients typed so far, the placeholder for the finished weight. */
export function rawWeight(form: EditorForm): number {
  return ingredientGrams(resolved(form));
}

export function formToDraft(form: EditorForm): RecipeDraft {
  const items = resolved(form);
  const typed = parseNumber(form.totalGrams);
  return {
    name: form.name,
    servings: parseNumber(form.servings),
    totalGrams: form.totalGrams.trim() ? typed : ingredientGrams(items),
    items: items.map((i) => ({ foodKey: i.foodKey, grams: i.grams })),
  };
}

/** Live totals while editing. */
export function formTotals(form: EditorForm): RecipeTotals {
  const d = formToDraft(form);
  return recipeTotals(resolved(form), d.totalGrams, d.servings);
}

/** Adds an ingredient (100 g by default); adding the same food again keeps one row. */
export function addItem(form: EditorForm, item: Omit<EditorItem, 'grams'>, grams = '100'): EditorForm {
  if (form.items.some((i) => i.foodKey === item.foodKey)) return form;
  return { ...form, items: [...form.items, { ...item, grams }] };
}
