import type { CoachProfile } from '@/features/coach/coach';
import type { Meal } from '@/features/diet/meals';
import type { PlannedExercise } from '@/features/training/plan';

/** The tables of the schema `body` in oevDB, as they come over the network. */
type Nutrients = { kcal: number; protein_g: number; carbs_g: number; fat_g: number };
export type Fields = {
  foods: Nutrients & { name: string; brand: string | null; basis: 'g' | 'ml' };
  recipes: { name: string; total_grams: number; servings: number; items: { foodKey: string; grams: number }[] };
  meals: Nutrients & { date: string; meal: Meal; food_key: string | null; name: string; grams: number; unit: 'g' | 'ml' };
  /** The id is the day from which it counts. */
  targets: Nutrients;
  /** The id is the weekday, '1' for Monday. */
  plan_days: { title: string; exercises: PlannedExercise[] };
  workouts: { date: string; title: string; weekday: number | null; finished_at: number | null };
  sets: { workout_id: string; exercise: string; reps: number | null; weight_kg: number | null };
  /** One row, with the id 'me'. */
  coach_profiles: { profile: CoachProfile };
};
export type Table = keyof Fields;
export const TABLES: Table[] = ['foods', 'recipes', 'meals', 'targets', 'plan_days', 'workouts', 'sets', 'coach_profiles'];

/** Times are of the device that made the change, in ms. `rev` comes from the database, and grows with every change. */
type Stamps = { id: string; created_at: number; updated_at: number; deleted_at: number | null; rev: number };
export type Row<T extends Table> = Fields[T] & Stamps;
export type AnyRow = Stamps & Record<string, unknown>;

/** The database keeps the version with the highest stamp. */
export const stampOf = (row: Stamps): number => Math.max(row.updated_at, row.deleted_at ?? 0);
