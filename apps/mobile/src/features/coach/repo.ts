import { asProfile, historyToText, planToText, type CoachDay, type CoachProfile, type CoachReply, type CoachRequest, type HistorySession } from '@oevbody/core/coach/coach';
import { addDays, dayKey } from '@oevbody/core/date';
import { asc, desc, eq, gte, isNotNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { userDb } from '@/db/user/client';
import { planDay, planExercise, program, setLog, workoutSession } from '@/db/user/schema';


/** How far back the coach looks. */
const HISTORY_DAYS = 28;

/** Stored in program.planJson for every plan the coach wrote and Adi accepted. */
interface ProgramJson {
  profile: CoachProfile;
  reply: CoachReply;
}

/**
 * Adi's coach profile from the last accepted coach plan: undefined while loading,
 * null before the intro chat is done (the Train tab then shows the intro).
 */
export function useCoachProfile(): CoachProfile | null | undefined {
  const { data, updatedAt } = useLiveQuery(userDb.select({ planJson: program.planJson }).from(program).orderBy(desc(program.id)).limit(1));
  if (!updatedAt) return undefined;
  return asProfile((data?.[0]?.planJson as ProgramJson | undefined)?.profile);
}

/** Forgets the coach profile so the intro chat runs again. The current weekly plan is kept until a new one is accepted. */
export async function resetCoachProfile(): Promise<void> {
  // Without WHERE, SQLite tells no listener, and neither the screen nor the sync would notice.
  await userDb.delete(program).where(isNotNull(program.id));
}

async function currentPlan(): Promise<CoachDay[]> {
  const rows = await userDb
    .select({ weekday: planDay.weekday, title: planDay.title, name: planExercise.name, sets: planExercise.sets, reps: planExercise.reps, weightKg: planExercise.weightKg })
    .from(planDay)
    .innerJoin(planExercise, eq(planExercise.planDayId, planDay.id))
    .orderBy(asc(planDay.weekday), asc(planExercise.position));
  const days = new Map<number, CoachDay>();
  for (const r of rows) {
    const day = days.get(r.weekday) ?? { weekday: r.weekday, title: r.title, exercises: [] };
    day.exercises.push({ name: r.name, sets: r.sets, reps: r.reps, weightKg: r.weightKg });
    days.set(r.weekday, day);
  }
  return [...days.values()];
}

async function recentHistory(today: string): Promise<HistorySession[]> {
  const rows = await userDb
    .select({ id: workoutSession.id, date: workoutSession.date, title: workoutSession.title, exercise: setLog.exerciseId, reps: setLog.reps, weightKg: setLog.weightKg })
    .from(workoutSession)
    .innerJoin(setLog, eq(setLog.sessionId, workoutSession.id))
    .where(gte(workoutSession.date, addDays(today, -HISTORY_DAYS)))
    .orderBy(asc(workoutSession.date), asc(workoutSession.startedAt), asc(workoutSession.id), asc(setLog.exerciseId), asc(setLog.setIndex), asc(setLog.id));
  const sessions = new Map<number, HistorySession>();
  for (const r of rows) {
    const s = sessions.get(r.id) ?? { date: r.date, title: r.title, sets: [] };
    s.sets.push({ exercise: r.exercise, reps: r.reps, weightKg: r.weightKg });
    sessions.set(r.id, s);
  }
  return [...sessions.values()];
}

export async function buildCoachRequest(profile: CoachProfile, request = '', today: string = dayKey()): Promise<CoachRequest> {
  const [plan, history] = await Promise.all([currentPlan(), recentHistory(today)]);
  return { ...profile, today, currentPlan: planToText(plan), history: historyToText(history), request: request.trim() };
}

/** Replaces the whole weekly plan with the coach's plan and keeps a copy in `program`. Logged workouts are kept. */
export async function acceptCoachPlan(profile: CoachProfile, reply: CoachReply, today: string = dayKey()): Promise<void> {
  await userDb.transaction(async (tx) => {
    await tx.delete(planDay);
    for (const d of reply.days) {
      const [row] = await tx.insert(planDay).values({ weekday: d.weekday, title: d.title }).returning({ id: planDay.id });
      await tx.insert(planExercise).values(d.exercises.map((e, position) => ({ planDayId: row.id, position, ...e })));
    }
    const json: ProgramJson = { profile, reply };
    await tx.insert(program).values({ goal: profile.goal, startDate: today, weeks: 1, daysPerWeek: profile.daysPerWeek, planJson: json });
  });
}
