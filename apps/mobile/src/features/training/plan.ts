/** Pure helpers for the weekly training plan and set logging (no DB access, so they're unit tested). */
import { parseDayKey } from '@/lib/date';

export const WEEKDAYS = [
  { weekday: 1, short: 'Mon', long: 'Monday' },
  { weekday: 2, short: 'Tue', long: 'Tuesday' },
  { weekday: 3, short: 'Wed', long: 'Wednesday' },
  { weekday: 4, short: 'Thu', long: 'Thursday' },
  { weekday: 5, short: 'Fri', long: 'Friday' },
  { weekday: 6, short: 'Sat', long: 'Saturday' },
  { weekday: 7, short: 'Sun', long: 'Sunday' },
] as const;

/** 1 = Monday … 7 = Sunday for a YYYY-MM-DD day. */
export function weekdayOf(day: string): number {
  const js = parseDayKey(day).getDay(); // 0 = Sunday
  return js === 0 ? 7 : js;
}

export function weekdayName(weekday: number): string {
  return WEEKDAYS.find((w) => w.weekday === weekday)?.long ?? '';
}

export interface PlannedExercise {
  name: string;
  sets: number;
  reps: number;
  /** null = bodyweight. */
  weightKg: number | null;
}

export interface PlanDayDraft {
  title: string;
  exercises: PlannedExercise[];
}

/** Text fields as typed in the editor. */
export interface ExerciseForm {
  name: string;
  sets: string;
  reps: string;
  weight: string;
}

function num(text: string): number {
  const t = text.trim().replace(',', '.');
  return t === '' ? NaN : Number(t);
}

/** Parses the plan editor. Blank exercise rows are ignored. */
export function parsePlanDay(
  title: string,
  rows: ExerciseForm[],
): { ok: true; value: PlanDayDraft } | { ok: false; error: string } {
  const filled = rows.filter((r) => r.name.trim() || r.sets.trim() || r.reps.trim() || r.weight.trim());
  if (!title.trim()) return { ok: false, error: 'Give the workout a name, e.g. Push or Legs.' };
  if (filled.length === 0) return { ok: false, error: 'Add at least one exercise.' };
  const exercises: PlannedExercise[] = [];
  for (const r of filled) {
    const name = r.name.trim();
    if (!name) return { ok: false, error: 'Every exercise needs a name.' };
    const sets = num(r.sets);
    const reps = num(r.reps);
    if (!Number.isInteger(sets) || sets < 1 || sets > 20) return { ok: false, error: `${name}: sets must be a whole number from 1 to 20.` };
    if (!Number.isInteger(reps) || reps < 1 || reps > 100) return { ok: false, error: `${name}: reps must be a whole number from 1 to 100.` };
    let weightKg: number | null = null;
    if (r.weight.trim()) {
      weightKg = num(r.weight);
      if (!Number.isFinite(weightKg) || weightKg < 0 || weightKg > 1000) return { ok: false, error: `${name}: weight must be 0–1000 kg, or empty for bodyweight.` };
    }
    exercises.push({ name, sets, reps, weightKg });
  }
  return { ok: true, value: { title: title.trim(), exercises } };
}

export function exerciseToForm(e: PlannedExercise): ExerciseForm {
  return { name: e.name, sets: String(e.sets), reps: String(e.reps), weight: e.weightKg == null ? '' : String(e.weightKg) };
}

export const EMPTY_EXERCISE: ExerciseForm = { name: '', sets: '3', reps: '10', weight: '' };

/** Parses one logged set. Weight may be empty (bodyweight). */
export function parseSet(reps: string, weight: string): { ok: true; reps: number; weightKg: number | null } | { ok: false; error: string } {
  const r = num(reps);
  if (!Number.isInteger(r) || r < 0 || r > 1000) return { ok: false, error: 'Reps must be a whole number.' };
  if (!weight.trim()) return { ok: true, reps: r, weightKg: null };
  const w = num(weight);
  if (!Number.isFinite(w) || w < 0 || w > 1000) return { ok: false, error: 'Weight must be 0–1000 kg.' };
  return { ok: true, reps: r, weightKg: w };
}

export interface LoggedSet {
  reps: number | null;
  weightKg: number | null;
}

/**
 * What to put in the inputs for the next set: repeat the set just done,
 * else the same set from last time, else the plan's target.
 */
export function nextSetPrefill(done: LoggedSet[], lastTime: LoggedSet[], planned?: PlannedExercise): { reps: string; weight: string } {
  const src: LoggedSet | undefined =
    done[done.length - 1] ?? lastTime[0] ?? (planned ? { reps: planned.reps, weightKg: planned.weightKg } : undefined);
  if (done.length > 0 && lastTime[done.length]) {
    // Following last time's progression (e.g. a back-off set) beats repeating.
    const lt = lastTime[done.length];
    return { reps: lt.reps == null ? '' : String(lt.reps), weight: lt.weightKg == null ? '' : String(lt.weightKg) };
  }
  return { reps: src?.reps == null ? '' : String(src.reps), weight: src?.weightKg == null ? '' : String(src.weightKg) };
}

/** "8 × 60 kg", or "12 reps" for bodyweight. */
export function formatSet(s: LoggedSet): string {
  const reps = s.reps ?? 0;
  return s.weightKg == null ? `${reps} reps` : `${reps} × ${formatKg(s.weightKg)} kg`;
}

/** "3 × 10 · 60 kg" for a planned exercise. */
export function formatTarget(e: PlannedExercise): string {
  return `${e.sets} × ${e.reps}${e.weightKg == null ? '' : ` · ${formatKg(e.weightKg)} kg`}`;
}

function formatKg(kg: number): string {
  return String(Math.round(kg * 100) / 100);
}

/** Total kg lifted (reps × weight), ignoring bodyweight sets. */
export function volumeKg(sets: LoggedSet[]): number {
  return Math.round(sets.reduce((sum, s) => sum + (s.reps ?? 0) * (s.weightKg ?? 0), 0));
}
