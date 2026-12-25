import { weekdayOf } from '@oevbody/core/training/plan';

import { columnsOf } from './derive';
import type { Change, Store } from './store';
import type { Actions, Data } from './types';

/** What the database takes for a name. */
const NAME = 200;
const newId = () => crypto.randomUUID();
const idOf = (key: string) => key.slice(key.indexOf(':') + 1);

export function makeActions(store: Store, data: Data): Actions {
  const save = (...changes: Change[]) => void store.save(changes);
  return {
    logFoods: (entries) =>
      save(
        ...entries.map(({ date, meal, foodKey, name, grams, unit, ...macros }): Change => ({
          table: 'meals', id: newId(), set: { date, meal, food_key: foodKey, name: name.slice(0, NAME), grams, unit, ...columnsOf(macros) },
        })),
      ),
    moveEntry: (id, meal) => save({ table: 'meals', id, set: { meal } }),
    deleteEntry: (id) => save({ table: 'meals', id, delete: true }),
    addFood: ({ name, brand, basis, per100 }) => {
      const id = newId();
      save({ table: 'foods', id, set: { name, brand, basis, ...columnsOf(per100) } });
      return `user:${id}`;
    },
    deleteFood: (key) => save({ table: 'foods', id: idOf(key), delete: true }),
    saveRecipe: ({ name, totalGrams, servings, items }, id = newId()) => {
      save({ table: 'recipes', id, set: { name: name.trim(), total_grams: totalGrams, servings, items } });
      return id;
    },
    deleteRecipe: (id) => save({ table: 'recipes', id, delete: true }),
    saveTarget: (target, from) => save({ table: 'targets', id: from, set: columnsOf(target) }),
    savePlanDay: (weekday, day) => save({ table: 'plan_days', id: String(weekday), ...(day ? { set: day } : { delete: true }) }),
    startWorkout: (date) => {
      const { workouts, plan } = data;
      const open = workouts.find((w) => w.date === date && !w.finished);
      if (open) return open.id;
      const id = newId();
      const weekday = weekdayOf(date);
      const day = plan[weekday];
      save({ table: 'workouts', id, set: { date, title: day?.title ?? 'Workout', weekday: day ? weekday : null, finished_at: null } });
      return id;
    },
    logSet: (workoutId, exercise, { reps, weightKg }) =>
      save({ table: 'sets', id: newId(), set: { workout_id: workoutId, exercise, reps, weight_kg: weightKg } }),
    deleteSet: (id) => save({ table: 'sets', id, delete: true }),
    finishWorkout: (id, finished) => save({ table: 'workouts', id, set: { finished_at: finished ? Date.now() : null } }),
    deleteWorkout: (id) =>
      save(
        ...(data.workouts.find((w) => w.id === id)?.sets ?? []).map((s): Change => ({ table: 'sets', id: s.id, delete: true })),
        { table: 'workouts', id, delete: true },
      ),
    saveProfile: (profile) => save({ table: 'coach_profiles', id: 'me', set: { profile } }),
    usePlan: ({ days }) =>
      save(
        ...[1, 2, 3, 4, 5, 6, 7].map((weekday): Change => {
          const day = days.find((d) => d.weekday === weekday);
          const id = String(weekday);
          return day ? { table: 'plan_days', id, set: { title: day.title, exercises: day.exercises } } : { table: 'plan_days', id, delete: true };
        }),
      ),
  };
}
