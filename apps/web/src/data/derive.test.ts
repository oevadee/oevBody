import type { AnyRow } from '@oevbody/core/sync/rows';
import { expect, test } from 'vitest';

import { makeCatalogue } from './catalogue';
import { coachRequest, deriveData } from './derive';
import { createStore, type Change } from './store';

const catalogue = makeCatalogue([['off:1', 'Oats', '', 'g', 400, 10, 60, 8, '', []]]);

async function dataWith(changes: Change[]) {
  let time = 0;
  const store = createStore({ pull: async (): Promise<AnyRow[]> => [], push: async () => {} }, () => ++time);
  for (const change of changes) await store.save([change]);
  return deriveData(store.get().tables, catalogue);
}
const target = (kcal: number) => ({ kcal, protein_g: 1, carbs_g: 1, fat_g: 1 });

test('a target counts from its day until the next one', async () => {
  const { targetOn } = await dataWith([
    { table: 'targets', id: '2026-12-20', set: target(2000) },
    { table: 'targets', id: '2026-12-24', set: target(2400) },
  ]);
  expect(targetOn('2026-12-19')).toBeNull();
  expect(targetOn('2026-12-23')?.kcal).toBe(2000);
  expect(targetOn('2027-01-01')?.kcal).toBe(2400);
});

test('a recipe can be logged, with the values of its ingredients', async () => {
  const { findFood } = await dataWith([
    { table: 'foods', id: 'milk', set: { name: 'Milk', brand: null, basis: 'ml', kcal: 50, protein_g: 3, carbs_g: 5, fat_g: 2 } },
    { table: 'recipes', id: 'r', set: { name: 'Porridge', total_grams: 200, servings: 2, items: [{ foodKey: 'off:1', grams: 50 }, { foodKey: 'user:milk', grams: 200 }] } },
  ]);
  expect(findFood('recipe:r')).toMatchObject({ name: 'Porridge', per100: { kcal: 150 }, servings: [{ grams: 100 }] });
});

test('sets come in the order they were done, workouts newest first', async () => {
  const workout = (date: string) => ({ date, title: 'Legs', weekday: 4, finished_at: 1 });
  const data = await dataWith([
    { table: 'workouts', id: 'new', set: workout('2026-12-24') },
    { table: 'workouts', id: 'old', set: workout('2026-10-01') },
    { table: 'sets', id: 'z', set: { workout_id: 'new', exercise: 'Back squat', reps: 6, weight_kg: 90 } },
    { table: 'sets', id: 'a', set: { workout_id: 'new', exercise: 'Back squat', reps: 5, weight_kg: 90 } },
  ]);
  expect(data.workouts.map((w) => w.id)).toEqual(['new', 'old']);
  expect(data.workouts[0]!.sets.map((s) => s.reps)).toEqual([6, 5]);
  const profile = { goal: 'x', age: 30, heightCm: 180, weightKg: 80, lifestyle: 'x', diet: 'x', daysPerWeek: 3, notes: 'x' };
  const request = coachRequest(data, profile, ' more ', '2026-12-24');
  expect(request.history).toBe('2026-12-24 Legs: Back squat 6×90, 5×90');
  expect(request).toMatchObject({ currentPlan: '(no plan yet)', request: 'more' });
});
