import { dayKey } from '@oevbody/core/date';
import type { Macros } from '@oevbody/core/food/macros';
import { desc, lte } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { userDb } from '@/db/user/client';
import { dailyTarget } from '@/db/user/schema';

/**
 * The target in force on `day`: the latest row with effectiveFrom <= day.
 * Rows are history, so changing targets today doesn't rewrite past days.
 */
export function useDailyTarget(day: string = dayKey()) {
  const { data } = useLiveQuery(
    userDb
      .select()
      .from(dailyTarget)
      .where(lte(dailyTarget.effectiveFrom, day))
      .orderBy(desc(dailyTarget.effectiveFrom))
      .limit(1),
    [day],
  );
  return data?.[0];
}

/** Saves targets effective from `day` (today by default), replacing any row for that same day. */
export async function saveDailyTarget(target: Macros, day: string = dayKey()) {
  await userDb
    .insert(dailyTarget)
    .values({ effectiveFrom: day, ...target })
    .onConflictDoUpdate({ target: dailyTarget.effectiveFrom, set: { ...target } });
}
