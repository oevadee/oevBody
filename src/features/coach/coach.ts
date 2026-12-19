/**
 * Pure helpers for the AI coach (no DB or network, so they're unit tested).
 * The app sends a CoachRequest to the `coach` Supabase Edge Function, which asks Claude
 * and returns a CoachReply. The reply is validated here before it can replace the plan.
 */
import { exerciseToForm, parsePlanDay, type LoggedSet, type PlanDayDraft, type PlannedExercise } from '@/features/training/plan';

export interface CoachProfile {
  /** Free text, e.g. "Build muscle, bench 100 kg by summer". */
  goal: string;
  daysPerWeek: number;
  /** Injuries, equipment, time per session… */
  notes: string;
}

export interface CoachRequest extends CoachProfile {
  today: string;
  /** Current weekly plan, as compact text. */
  currentPlan: string;
  /** Recent workouts, as compact text. */
  history: string;
}

export interface CoachDay extends PlanDayDraft {
  weekday: number;
}

export interface CoachReply {
  /** Short explanation for Adi: what changed and why. */
  summary: string;
  days: CoachDay[];
}

export const DEFAULT_PROFILE: CoachProfile = { goal: '', daysPerWeek: 3, notes: '' };

export interface HistorySession {
  date: string;
  title: string;
  sets: ({ exercise: string } & LoggedSet)[];
}

function kg(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** "Bench press 3×8 @ 60 kg" */
export function formatPlanned(e: PlannedExercise): string {
  return `${e.name} ${e.sets}×${e.reps}${e.weightKg == null ? ' (bodyweight)' : ` @ ${kg(e.weightKg)} kg`}`;
}

export function planToText(days: CoachDay[]): string {
  if (days.length === 0) return '(no plan yet)';
  return [...days]
    .sort((a, b) => a.weekday - b.weekday)
    .map((d) => `Day ${d.weekday} – ${d.title}: ${d.exercises.map(formatPlanned).join('; ')}`)
    .join('\n');
}

/**
 * One line per workout, sets grouped by exercise:
 * "2026-12-15 Push: Bench press 8×60, 8×60, 6×60; Dips 12, 10"
 */
export function historyToText(sessions: HistorySession[]): string {
  const lines = sessions
    .filter((s) => s.sets.length > 0)
    .map((s) => {
      const byExercise = new Map<string, string[]>();
      for (const set of s.sets) {
        const list = byExercise.get(set.exercise) ?? [];
        list.push(set.weightKg == null ? `${set.reps ?? 0}` : `${set.reps ?? 0}×${kg(set.weightKg)}`);
        byExercise.set(set.exercise, list);
      }
      const parts = [...byExercise].map(([name, sets]) => `${name} ${sets.join(', ')}`);
      return `${s.date} ${s.title}: ${parts.join('; ')}`;
    });
  return lines.length ? lines.join('\n') : '(no workouts logged yet)';
}

export function validateProfile(p: CoachProfile): string | null {
  if (!p.goal.trim()) return 'Tell the coach your goal first.';
  if (!Number.isInteger(p.daysPerWeek) || p.daysPerWeek < 1 || p.daysPerWeek > 7) return 'Days per week must be 1 to 7.';
  return null;
}

/** Checks the function's reply with the same rules as the plan editor. */
export function parseCoachReply(raw: unknown): { ok: true; value: CoachReply } | { ok: false; error: string } {
  const r = raw as Partial<CoachReply> | null;
  if (!r || typeof r !== 'object' || !Array.isArray(r.days)) return { ok: false, error: 'The coach sent an unexpected reply.' };
  const seen = new Set<number>();
  const days: CoachDay[] = [];
  for (const d of r.days) {
    if (!d || !Number.isInteger(d.weekday) || d.weekday < 1 || d.weekday > 7 || seen.has(d.weekday)) {
      return { ok: false, error: 'The coach sent an invalid weekday.' };
    }
    seen.add(d.weekday);
    if (!Array.isArray(d.exercises)) return { ok: false, error: 'The coach sent a day without exercises.' };
    const parsed = parsePlanDay(
      String(d.title ?? ''),
      d.exercises.map((e) => exerciseToForm({ name: String(e?.name ?? ''), sets: Number(e?.sets), reps: Number(e?.reps), weightKg: e?.weightKg ?? null })),
    );
    if (!parsed.ok) return { ok: false, error: `Coach plan: ${parsed.error}` };
    days.push({ weekday: d.weekday, ...parsed.value });
  }
  if (days.length === 0) return { ok: false, error: 'The coach sent an empty plan.' };
  days.sort((a, b) => a.weekday - b.weekday);
  return { ok: true, value: { summary: String(r.summary ?? '').trim(), days } };
}
