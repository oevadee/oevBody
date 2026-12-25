import type { CoachProfile, CoachReply } from '@oevbody/core/coach/coach';
import type { Meal } from '@oevbody/core/diet/meals';
import type { Macros } from '@oevbody/core/food/macros';
import type { RecipeDraft } from '@oevbody/core/recipes/draft';
import type { LoggedSet, PlanDayDraft } from '@oevbody/core/training/plan';

/** Anything that can be logged. The keys are "off:590…" from the catalogue, "user:<id>" and "recipe:<id>". */
export type Food = {
  key: string;
  kind: 'catalog' | 'custom' | 'recipe';
  name: string;
  brand: string | null;
  basis: 'g' | 'ml';
  per100: Macros;
  servings: { label: string; grams: number }[];
  flags?: string;
};
export type NewFood = Pick<Food, 'name' | 'brand' | 'basis' | 'per100'>;

/** A logged food. It keeps its own numbers, so history stays when a food changes. */
export type Entry = Macros & {
  id: string; date: string; meal: Meal; foodKey: string | null; name: string; grams: number; unit: 'g' | 'ml'; createdAt: number;
};
export type NewEntry = Omit<Entry, 'id' | 'createdAt'>;

export type Recipe = RecipeDraft & { id: string };
export type SetEntry = LoggedSet & { id: string; exercise: string };
/** Newest first in lists. The sets are in the order in which they were done. */
export type Workout = { id: string; date: string; title: string; weekday: number | null; finished: boolean; createdAt: number; sets: SetEntry[] };
export type Plan = Partial<Record<number, PlanDayDraft>>;

export type Data = {
  /** The person's own foods and recipes, newest first. */
  ownFoods: Food[];
  recipes: Recipe[];
  entries: Entry[];
  plan: Plan;
  workouts: Workout[];
  /** Null before the coach asked its questions. */
  profile: CoachProfile | null;
  findFood: (key: string) => Food | undefined;
  targetOn: (date: string) => Macros | null;
};

/** Every action shows at once. When it cannot be saved it is taken back, and the page says so. */
export type Actions = {
  logFoods: (entries: NewEntry[]) => void;
  moveEntry: (id: string, meal: Meal) => void;
  deleteEntry: (id: string) => void;
  /** Returns its key. */
  addFood: (food: NewFood) => string;
  deleteFood: (key: string) => void;
  /** Returns its id. */
  saveRecipe: (draft: RecipeDraft, id?: string) => string;
  deleteRecipe: (id: string) => void;
  saveTarget: (target: Macros, from: string) => void;
  /** Null makes it a rest day. */
  savePlanDay: (weekday: number, day: PlanDayDraft | null) => void;
  /** Opens the workout of that day, or starts it. Returns its id. */
  startWorkout: (date: string) => string;
  logSet: (workoutId: string, exercise: string, set: LoggedSet) => void;
  deleteSet: (setId: string) => void;
  finishWorkout: (id: string, finished: boolean) => void;
  deleteWorkout: (id: string) => void;
  saveProfile: (profile: CoachProfile) => void;
  /** Replaces the whole weekly plan. */
  usePlan: (reply: CoachReply) => void;
};
