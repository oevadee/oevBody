import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import { macrosForAmount } from '@/features/food/macros';
import { weekdayOf } from '@/features/training/plan';

import { sampleData } from './sample';
import type { Actions, Data, Workout } from './types';

const Context = createContext<(Data & Actions) | null>(null);

/**
 * Everything the pages read and change. For now it is sample data in memory, so that the design can be tried.
 * The account's data takes its place behind the same `Data` and `Actions`.
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(sampleData);

  const value = useMemo(() => {
    const patch = (change: (now: Data) => Partial<Data>) => setData((now) => ({ ...now, ...change(now) }));
    const patchWorkout = (id: string, change: (workout: Workout) => Partial<Workout>) =>
      patch((now) => ({ workouts: now.workouts.map((w) => (w.id === id ? { ...w, ...change(w) } : w)) }));

    const actions: Actions = {
      logFood: (food, grams, meal, date) => {
        const entry = {
          id: crypto.randomUUID(), date, meal, foodKey: food.key, name: food.name, grams, unit: food.basis, ...macrosForAmount(food.per100, grams),
        };
        patch((now) => ({ entries: [...now.entries, entry] }));
      },
      moveEntry: (id, meal) => patch((now) => ({ entries: now.entries.map((e) => (e.id === id ? { ...e, meal } : e)) })),
      deleteEntry: (id) => patch((now) => ({ entries: now.entries.filter((e) => e.id !== id) })),
      addFood: (draft) => {
        const food = { ...draft, key: `user:${crypto.randomUUID()}`, kind: 'custom' as const, servings: [] };
        patch((now) => ({ foods: [food, ...now.foods] }));
        return food;
      },
      saveTarget: (target) => patch(() => ({ target })),
      startWorkout: (date) => {
        const open = data.workouts.find((w) => w.date === date && !w.finished);
        if (open) return open.id;
        const weekday = weekdayOf(date);
        const workout = { id: crypto.randomUUID(), date, title: data.plan[weekday]?.title ?? 'Workout', weekday, finished: false, sets: [] };
        patch((now) => ({ workouts: [workout, ...now.workouts] }));
        return workout.id;
      },
      logSet: (id, exercise, set) => patchWorkout(id, (w) => ({ sets: [...w.sets, { ...set, exercise, id: crypto.randomUUID() }] })),
      deleteSet: (id, setId) => patchWorkout(id, (w) => ({ sets: w.sets.filter((s) => s.id !== setId) })),
      finishWorkout: (id, finished) => patchWorkout(id, () => ({ finished })),
      deleteWorkout: (id) => patch((now) => ({ workouts: now.workouts.filter((w) => w.id !== id) })),
      askCoach: async () => {
        await new Promise((done) => setTimeout(done, 900));
        // A sample answer: every lift that has a weight goes up a little.
        const days = Object.entries(data.plan).map(([weekday, day]) => ({
          weekday: Number(weekday),
          title: day!.title,
          exercises: day!.exercises.map((e) => ({ ...e, weightKg: e.weightKg === null ? null : e.weightKg + 2.5 })),
        }));
        return { summary: 'You finished nearly every set last week, so each weight goes up by 2.5 kg. Keep the last rep clean.', days };
      },
      usePlan: (reply) => patch(() => ({ plan: Object.fromEntries(reply.days.map(({ weekday, ...day }) => [weekday, day])) })),
    };
    return { ...data, ...actions };
  }, [data]);

  return <Context value={value}>{children}</Context>;
}

export function useData(): Data & Actions {
  const value = useContext(Context);
  if (!value) throw new Error('useData needs DataProvider');
  return value;
}
