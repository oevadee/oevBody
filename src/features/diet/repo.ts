/** Writes to user.db for the diet features. Reads mostly happen through useLiveQuery in screens. */
import { eq } from 'drizzle-orm';

import { userDb } from '@/db/user/client';
import { customFood, mealLog } from '@/db/user/schema';
import { macrosForAmount, type Macros } from '@/features/food/macros';

import type { LoggableFood } from './foods';
import type { Meal } from './meals';

export async function logFood(food: LoggableFood, amount: number, meal: Meal, date: string) {
  const m = macrosForAmount(food.per100, amount);
  await userDb.insert(mealLog).values({
    date,
    meal,
    foodKey: food.key,
    recipeId: food.recipeId,
    name: food.name,
    grams: amount,
    unit: food.basis,
    ...m,
  });
}

export async function deleteLogEntry(id: number) {
  await userDb.delete(mealLog).where(eq(mealLog.id, id));
}

export async function moveLogEntry(id: number, meal: Meal) {
  await userDb.update(mealLog).set({ meal }).where(eq(mealLog.id, id));
}

export interface NewCustomFood extends Macros {
  name: string;
  brand: string | null;
  basis: 'g' | 'ml';
}

export async function createCustomFood(f: NewCustomFood): Promise<number> {
  const [row] = await userDb.insert(customFood).values(f).returning({ id: customFood.id });
  return row.id;
}

export async function deleteCustomFood(id: number) {
  await userDb.delete(customFood).where(eq(customFood.id, id));
}

/** Logs foods estimated from a photo. They have no catalogue entry, so foodKey stays null. */
export async function logEstimatedFoods(
  items: readonly { name: string; amount: number; unit: 'g' | 'ml'; per100: Macros }[],
  meal: Meal,
  date: string,
) {
  if (items.length === 0) return;
  await userDb.insert(mealLog).values(
    items.map((i) => ({
      date,
      meal,
      foodKey: null,
      recipeId: null,
      name: i.name,
      grams: i.amount,
      unit: i.unit,
      ...macrosForAmount(i.per100, i.amount),
    })),
  );
}
