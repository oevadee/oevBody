export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type Meal = (typeof MEALS)[number];

export const MEAL_LABELS: Record<Meal, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snacks',
};

export function isMeal(value: unknown): value is Meal {
  return typeof value === 'string' && (MEALS as readonly string[]).includes(value);
}

/** A sensible default meal for the time of day. */
export function defaultMeal(hour: number = new Date().getHours()): Meal {
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour >= 17 && hour < 22) return 'dinner';
  return 'snack';
}

/** Groups entries by meal, in breakfast → snack order, keeping every meal (possibly empty). */
export function groupByMeal<T extends { meal: Meal }>(entries: readonly T[]): { meal: Meal; entries: T[] }[] {
  return MEALS.map((meal) => ({ meal, entries: entries.filter((e) => e.meal === meal) }));
}

/** What a meal tile shows: how many items and their names, newest last. */
export function mealSummary(entries: readonly { name: string }[]): { count: string; names: string } {
  const n = entries.length;
  if (n === 0) return { count: 'Nothing yet', names: 'No food logged' };
  return { count: `${n} ${n === 1 ? 'item' : 'items'}`, names: entries.map((e) => e.name).join(', ') };
}

/** SF Symbol for each meal's tile. */
export const MEAL_ICONS = {
  breakfast: 'sunrise',
  lunch: 'fork.knife',
  dinner: 'moon.stars',
  snack: 'carrot',
} as const satisfies Record<Meal, string>;
