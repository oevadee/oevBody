import { dayKey } from '@oevbody/core/date';
import { streak } from '@oevbody/core/streak';
import { count, isNotNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { userDb } from '@/db/user/client';
import { mealLog, workoutSession } from '@/db/user/schema';

/** The three numbers on the profile. The web has the same. */
export function useProfileStats() {
  const workouts = useLiveQuery(userDb.select({ value: count() }).from(workoutSession).where(isNotNull(workoutSession.finishedAt)));
  const days = useLiveQuery(userDb.selectDistinct({ date: mealLog.date }).from(mealLog));
  const logged = days.updatedAt ? days.data.map(({ date }) => date) : null;
  return [
    { label: 'Workouts', value: workouts.updatedAt ? (workouts.data[0]?.value ?? 0) : null },
    { label: 'Days logged', value: logged?.length ?? null },
    { label: 'Day streak', value: logged && streak(logged, dayKey()) },
  ];
}
