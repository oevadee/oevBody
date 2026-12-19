/**
 * Pure helpers for photo meal logging (no DB or network, so they're unit tested).
 * The app sends a photo to the `food-photo` Edge Function; Claude replies with a list of
 * foods, an estimated amount for each and macros per 100 g / ml. Adi checks and edits the
 * amounts before anything is logged; macros are recomputed from per-100 values × amount.
 */
import { macrosForAmount, type Macros } from '@/features/food/macros';

export interface PhotoItem {
  name: string;
  /** Estimated amount, in `unit`. */
  grams: number;
  unit: 'g' | 'ml';
  per100: Macros;
}

export interface PhotoEstimate {
  note: string;
  items: PhotoItem[];
}

/** One editable row on the review screen. */
export interface PhotoItemDraft {
  name: string;
  amount: string;
  unit: 'g' | 'ml';
  per100: Macros;
  include: boolean;
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : Number.NaN);
const clamp = (n: number, max: number) => Math.min(Math.max(n, 0), max);

export function parsePhotoEstimate(raw: unknown): { ok: true; value: PhotoEstimate } | { ok: false; error: string } {
  const r = raw as { note?: unknown; items?: unknown } | null;
  if (!r || typeof r !== 'object' || !Array.isArray(r.items)) return { ok: false, error: 'Unexpected reply from the photo estimate.' };
  const items: PhotoItem[] = [];
  for (const it of r.items as Record<string, unknown>[]) {
    const name = String(it?.name ?? '').trim().slice(0, 80);
    const grams = num(it?.grams);
    const per = [num(it?.kcalPer100), num(it?.proteinPer100), num(it?.carbsPer100), num(it?.fatPer100)];
    if (!name || !(grams > 0) || per.some((n) => Number.isNaN(n))) continue;
    items.push({
      name,
      grams: Math.round(Math.min(grams, 5000)),
      unit: it?.unit === 'ml' ? 'ml' : 'g',
      per100: { kcal: clamp(per[0], 950), proteinG: clamp(per[1], 100), carbsG: clamp(per[2], 100), fatG: clamp(per[3], 100) },
    });
  }
  return { ok: true, value: { note: String(r.note ?? '').trim(), items } };
}

export function toDrafts(estimate: PhotoEstimate): PhotoItemDraft[] {
  return estimate.items.map((i) => ({ name: i.name, amount: String(i.grams), unit: i.unit, per100: i.per100, include: true }));
}

export function parseAmount(s: string): number {
  const n = Number(s.trim().replace(',', '.'));
  return Number.isFinite(n) && n > 0 && n <= 5000 ? n : Number.NaN;
}

export function draftMacros(d: PhotoItemDraft): Macros {
  return macrosForAmount(d.per100, parseAmount(d.amount));
}

/** The rows that will be logged, or an error naming the first bad one. */
export function draftsToLog(
  drafts: readonly PhotoItemDraft[],
): { ok: true; value: { name: string; amount: number; unit: 'g' | 'ml'; per100: Macros }[] } | { ok: false; error: string } {
  const value = [];
  for (const d of drafts) {
    if (!d.include) continue;
    const name = d.name.trim();
    if (!name) return { ok: false, error: 'Every food needs a name.' };
    const amount = parseAmount(d.amount);
    if (Number.isNaN(amount)) return { ok: false, error: `Check the amount for ${name}.` };
    value.push({ name, amount, unit: d.unit, per100: d.per100 });
  }
  if (value.length === 0) return { ok: false, error: 'Nothing selected to log.' };
  return { ok: true, value };
}
