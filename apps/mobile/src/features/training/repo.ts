import { dayKey } from '@oevbody/core/date';
import { weekdayOf, type LoggedSet, type PlanDayDraft, type PlannedExercise } from '@oevbody/core/training/plan';
import { and, asc, desc, eq, isNotNull, sql } from 'drizzle-orm';

import { userDb } from '@/db/user/client';
import { planDay, planExercise, setLog, workoutSession } from '@/db/user/schema';


export type PlanDayRow = typeof planDay.$inferSelect;
export type SetRow = typeof setLog.$inferSelect;
export type SessionRow = typeof workoutSession.$inferSelect;

export function planRef(weekday: number) {
  return `day:${weekday}`;
}

export function weekdayFromRef(ref: string | null): number | null {
  const m = ref?.match(/^day:([1-7])$/);
  return m ? Number(m[1]) : null;
}

export async function getPlanDay(weekday: number): Promise<{ day: PlanDayRow; exercises: PlannedExercise[] } | null> {
  const [day] = await userDb.select().from(planDay).where(eq(planDay.weekday, weekday));
  if (!day) return null;
  const rows = await userDb.select().from(planExercise).where(eq(planExercise.planDayId, day.id)).orderBy(asc(planExercise.position));
  return { day, exercises: rows.map(({ name, sets, reps, weightKg }) => ({ name, sets, reps, weightKg })) };
}

/** Replaces the plan for one weekday. */
export async function savePlanDay(weekday: number, draft: PlanDayDraft): Promise<void> {
  await userDb.transaction(async (tx) => {
    const [day] = await tx
      .insert(planDay)
      .values({ weekday, title: draft.title })
      .onConflictDoUpdate({ target: planDay.weekday, set: { title: draft.title } })
      .returning({ id: planDay.id });
    await tx.delete(planExercise).where(eq(planExercise.planDayId, day.id));
    await tx.insert(planExercise).values(draft.exercises.map((e, position) => ({ planDayId: day.id, position, ...e })));
  });
}

/** Makes a weekday a rest day. Logged workouts are kept. */
export async function deletePlanDay(weekday: number): Promise<void> {
  await userDb.delete(planDay).where(eq(planDay.weekday, weekday));
}

/** Starts a workout for `day`, titled after that weekday's plan. Returns the session id. */
export async function startWorkout(day: string = dayKey()): Promise<number> {
  const weekday = weekdayOf(day);
  const plan = await getPlanDay(weekday);
  const [row] = await userDb
    .insert(workoutSession)
    .values({
      date: day,
      title: plan?.day.title ?? 'Workout',
      plannedSessionRef: plan ? planRef(weekday) : null,
      startedAt: new Date(),
    })
    .returning({ id: workoutSession.id });
  return row.id;
}

export async function finishWorkout(id: number): Promise<void> {
  await userDb.update(workoutSession).set({ finishedAt: new Date() }).where(eq(workoutSession.id, id));
}

export async function reopenWorkout(id: number): Promise<void> {
  await userDb.update(workoutSession).set({ finishedAt: null }).where(eq(workoutSession.id, id));
}

/** Deletes a workout and its sets. */
export async function deleteWorkout(id: number): Promise<void> {
  await userDb.delete(workoutSession).where(eq(workoutSession.id, id));
}

export async function logSet(sessionId: number, exercise: string, set: LoggedSet): Promise<void> {
  const [{ n }] = await userDb
    .select({ n: sql<number>`count(*)` })
    .from(setLog)
    .where(and(eq(setLog.sessionId, sessionId), eq(setLog.exerciseId, exercise)));
  await userDb.insert(setLog).values({ sessionId, exerciseId: exercise, setIndex: n, reps: set.reps, weightKg: set.weightKg });
}

export async function deleteSet(id: number): Promise<void> {
  await userDb.delete(setLog).where(eq(setLog.id, id));
}

/**
 * Sets of `exercise` from the most recent earlier workout that had it (case-insensitive name match). Earlier by date,
 * as a workout from another device can have a higher id.
 */
export async function lastTimeSets(exercise: string, beforeSessionId: number): Promise<{ date: string; sets: LoggedSet[] } | null> {
  const name = exercise.trim().toLowerCase();
  const earlier = sql`(${workoutSession.date}, ${workoutSession.startedAt}) < (SELECT date, started_at FROM workout_session WHERE id = ${beforeSessionId})`;
  const [prev] = await userDb
    .select({ id: workoutSession.id, date: workoutSession.date })
    .from(setLog)
    .innerJoin(workoutSession, eq(setLog.sessionId, workoutSession.id))
    .where(and(sql`lower(${setLog.exerciseId}) = ${name}`, earlier, isNotNull(setLog.reps)))
    .orderBy(desc(workoutSession.date), desc(workoutSession.startedAt))
    .limit(1);
  if (!prev) return null;
  const sets = await userDb
    .select({ reps: setLog.reps, weightKg: setLog.weightKg })
    .from(setLog)
    .where(and(eq(setLog.sessionId, prev.id), sql`lower(${setLog.exerciseId}) = ${name}`))
    .orderBy(asc(setLog.setIndex), asc(setLog.id));
  return { date: prev.date, sets };
}
