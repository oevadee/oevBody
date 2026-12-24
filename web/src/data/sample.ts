import type { Meal } from '@/features/diet/meals';
import { macrosForAmount } from '@/features/food/macros';
import type { LoggedSet, PlannedExercise } from '@/features/training/plan';
import { weekdayOf } from '@/features/training/plan';
import { addDays, dayKey } from '@/lib/date';

import foods from './sample-foods.json';
import type { Data, Entry, Food, Workout } from './types';

/** Made-up days for the mockup. The foods and their numbers are from the real catalogue. */
export function sampleData(): Data {
  const today = dayKey();
  const all: Food[] = [
    ...(foods as Food[]),
    {
      key: 'recipe:1', kind: 'recipe', name: 'Overnight oats', brand: null, basis: 'g',
      per100: { kcal: 148, proteinG: 8.1, carbsG: 19.6, fatG: 3.9 }, servings: [{ label: '1 serving', grams: 320 }],
    },
    {
      key: 'recipe:2', kind: 'recipe', name: 'Chicken and rice', brand: null, basis: 'g',
      per100: { kcal: 142, proteinG: 13.2, carbsG: 16.4, fatG: 2.4 }, servings: [{ label: '1 serving', grams: 450 }],
    },
    {
      key: 'user:1', kind: 'custom', name: 'Protein bar', brand: 'Bakery on the corner', basis: 'g',
      per100: { kcal: 362, proteinG: 31, carbsG: 38, fatG: 9.5 }, servings: [],
    },
  ];
  const food = (key: string) => all.find((f) => f.key === key)!;
  let made = 0;
  const id = (kind: string) => `${kind}-${++made}`;
  const ate = (day: number, meal: Meal, key: string, grams: number): Entry => {
    const f = food(key);
    return { id: id('entry'), date: addDays(today, day), meal, foodKey: key, name: f.name, grams, unit: f.basis, ...macrosForAmount(f.per100, grams) };
  };
  const did = (day: number, title: string, sets: [string, LoggedSet[]][]): Workout => ({
    id: id('workout'),
    date: addDays(today, day),
    title,
    weekday: weekdayOf(addDays(today, day)),
    finished: true,
    sets: sets.flatMap(([exercise, list]) => list.map((set) => ({ ...set, exercise, id: id('set') }))),
  });
  const set = (reps: number, weightKg: number | null): LoggedSet => ({ reps, weightKg });
  const plan = (name: string, sets: number, reps: number, weightKg: number | null): PlannedExercise => ({ name, sets, reps, weightKg });
  const at = (day: number) => weekdayOf(addDays(today, day));

  return {
    foods: all,
    entries: [
      ate(0, 'breakfast', 'recipe:1', 320),
      ate(0, 'breakfast', 'sample:banan', 120),
      ate(0, 'lunch', 'recipe:2', 450),
      ate(0, 'lunch', 'sample:pomidor', 120),
      ate(0, 'snack', 'off:5900531004667', 150),
      ate(-1, 'breakfast', 'off:5900340009068', 105),
      ate(-1, 'breakfast', 'off:5907809285742', 125),
      ate(-1, 'lunch', 'off:5900488010162', 350),
      ate(-1, 'dinner', 'recipe:2', 450),
      ate(-1, 'snack', 'off:5902241743485', 30),
    ],
    target: { kcal: 2400, proteinG: 160, carbsG: 270, fatG: 75 },
    // Around today, so that the mockup always opens on a training day.
    plan: {
      [at(0)]: { title: 'Legs', exercises: [plan('Back squat', 4, 6, 90), plan('Romanian deadlift', 3, 8, 80), plan('Leg press', 3, 12, 140), plan('Calf raise', 3, 15, 50)] },
      [at(2)]: { title: 'Push', exercises: [plan('Bench press', 4, 8, 70), plan('Overhead press', 3, 8, 42.5), plan('Dips', 3, 10, null)] },
      [at(4)]: { title: 'Pull', exercises: [plan('Pull-up', 4, 8, null), plan('Barbell row', 3, 10, 60), plan('Biceps curl', 3, 12, 14)] },
    },
    workouts: [
      did(-3, 'Pull', [['Pull-up', [set(8, null), set(8, null), set(7, null), set(6, null)]], ['Barbell row', [set(10, 60), set(10, 60), set(9, 60)]], ['Biceps curl', [set(12, 14), set(12, 14), set(10, 14)]]]),
      did(-5, 'Push', [['Bench press', [set(8, 67.5), set(8, 67.5), set(8, 67.5), set(7, 67.5)]], ['Overhead press', [set(8, 40), set(8, 40), set(8, 40)]], ['Dips', [set(10, null), set(10, null), set(9, null)]]]),
      did(-7, 'Legs', [['Back squat', [set(6, 87.5), set(6, 87.5), set(6, 87.5), set(5, 87.5)]], ['Romanian deadlift', [set(8, 77.5), set(8, 77.5), set(8, 77.5)]], ['Leg press', [set(12, 130), set(12, 130), set(12, 130)]]]),
    ],
    profile: {
      goal: 'Build muscle and stay lean', age: 30, heightCm: 180, weightKg: 80, daysPerWeek: 3,
      lifestyle: 'Desk job', diet: 'Around 2400 kcal', notes: 'Full gym, one hour',
    },
  };
}
