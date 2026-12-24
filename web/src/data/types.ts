import type { CoachProfile, CoachReply } from '@/features/coach/coach';
import type { Meal } from '@/features/diet/meals';
import type { Macros } from '@/features/food/macros';
import type { LoggedSet, PlanDayDraft } from '@/features/training/plan';

/** Anything that can be logged. The keys are those of the iPhone app, see its food-ref.ts. */
export type Food = {
  key: string;
  kind: 'catalog' | 'custom' | 'recipe';
  name: string;
  brand: string | null;
  basis: 'g' | 'ml';
  per100: Macros;
  servings: { label: string; grams: number }[];
};

/** A logged food. It keeps its own numbers, so history stays when a food changes. */
export type Entry = Macros & { id: string; date: string; meal: Meal; foodKey: string; name: string; grams: number; unit: 'g' | 'ml' };

export type SetEntry = LoggedSet & { id: string; exercise: string };

export type Workout = { id: string; date: string; title: string; weekday: number; finished: boolean; sets: SetEntry[] };

export type Data = {
  foods: Food[];
  entries: Entry[];
  target: Macros | null;
  /** By weekday, 1 = Monday. A day without a plan is a rest day. */
  plan: Partial<Record<number, PlanDayDraft>>;
  workouts: Workout[];
  profile: CoachProfile;
};

export type Actions = {
  logFood: (food: Food, grams: number, meal: Meal, date: string) => void;
  moveEntry: (id: string, meal: Meal) => void;
  deleteEntry: (id: string) => void;
  addFood: (food: Omit<Food, 'key' | 'kind' | 'servings'>) => Food;
  saveTarget: (target: Macros) => void;
  /** Opens today's workout, or starts it. Returns its id. */
  startWorkout: (date: string) => string;
  logSet: (workoutId: string, exercise: string, set: LoggedSet) => void;
  deleteSet: (workoutId: string, setId: string) => void;
  finishWorkout: (id: string, finished: boolean) => void;
  deleteWorkout: (id: string) => void;
  askCoach: (request: string) => Promise<CoachReply>;
  usePlan: (reply: CoachReply) => void;
};
