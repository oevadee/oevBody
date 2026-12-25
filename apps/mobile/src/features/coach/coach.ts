/**
 * Pure helpers for the AI coach (no DB or network, so they're unit tested).
 * The app sends a CoachRequest to the `coach` Supabase Edge Function, which asks Claude
 * and returns a CoachReply. The reply is validated here before it can replace the plan.
 */
import { exerciseToForm, parsePlanDay, type LoggedSet, type PlanDayDraft, type PlannedExercise } from '@/features/training/plan';

export interface CoachProfile {
  /** Free text, e.g. "Build muscle, bench 100 kg by summer". */
  goal: string;
  age: number;
  heightCm: number;
  weightKg: number;
  /** Job, daily activity, other sports. */
  lifestyle: string;
  /** How Adi eats now. */
  diet: string;
  daysPerWeek: number;
  /** Training experience, injuries, equipment, time per session… */
  notes: string;
}

export interface CoachRequest extends CoachProfile {
  today: string;
  /** Current weekly plan, as compact text. */
  currentPlan: string;
  /** Recent workouts, as compact text. */
  history: string;
  /** What Adi wants changed this time; empty for "just write next week". */
  request: string;
}

type Keyboard = 'default' | 'number-pad' | 'decimal-pad';

export interface IntroStep {
  key: keyof CoachProfile;
  question: string;
  placeholder: string;
  keyboard: Keyboard;
  /** Quick answers shown as tappable chips. */
  chips?: string[];
}

/** The intro chat: the coach asks these one at a time before the first plan. */
export const INTRO_STEPS: IntroStep[] = [
  {
    key: 'goal',
    question: 'Hi, I’m your coach. Let’s set up your training. What’s your main goal? For example build muscle, lose fat, get stronger or get fit for a sport.',
    placeholder: 'e.g. Build muscle and lose a bit of fat',
    keyboard: 'default',
    chips: ['Build muscle', 'Lose fat', 'Get stronger', 'Get fit'],
  },
  { key: 'age', question: 'How old are you?', placeholder: 'Age', keyboard: 'number-pad' },
  { key: 'heightCm', question: 'How tall are you, in cm?', placeholder: 'e.g. 180', keyboard: 'number-pad' },
  { key: 'weightKg', question: 'And how much do you weigh, in kg?', placeholder: 'e.g. 82.5', keyboard: 'decimal-pad' },
  {
    key: 'lifestyle',
    question: 'What does a normal day look like? Desk job, on your feet, physical work? Any sport besides the gym?',
    placeholder: 'e.g. Desk job, I cycle to work',
    keyboard: 'default',
  },
  {
    key: 'diet',
    question: 'How do you eat right now? For example roughly how much protein, vegetarian, cutting or bulking.',
    placeholder: 'e.g. Normal diet, around 2500 kcal, not much protein',
    keyboard: 'default',
  },
  { key: 'daysPerWeek', question: 'How many days a week can you train?', placeholder: '1 to 7', keyboard: 'number-pad', chips: ['2', '3', '4', '5'] },
  {
    key: 'notes',
    question: 'Last one: how long have you been training, and any injuries, equipment or time limits? Say “none” if not.',
    placeholder: 'e.g. 1 year, full gym, max 1 hour, bad left knee',
    keyboard: 'default',
  },
];

function toNumber(text: string): number {
  const t = text.trim().replace(',', '.');
  return t === '' ? NaN : Number(t);
}

/** Checks one intro answer. Returns the value to store, or a short error the coach replies with. */
export function parseIntroAnswer(key: keyof CoachProfile, text: string): { ok: true; value: string | number } | { ok: false; error: string } {
  const t = text.trim();
  switch (key) {
    case 'age': {
      const n = toNumber(t);
      return Number.isInteger(n) && n >= 10 && n <= 100 ? { ok: true, value: n } : { ok: false, error: 'Just your age as a number, e.g. 28.' };
    }
    case 'heightCm': {
      const n = toNumber(t);
      return n >= 100 && n <= 250 ? { ok: true, value: Math.round(n) } : { ok: false, error: 'Height in centimetres, e.g. 180.' };
    }
    case 'weightKg': {
      const n = toNumber(t);
      return n >= 30 && n <= 300 ? { ok: true, value: Math.round(n * 10) / 10 } : { ok: false, error: 'Weight in kg, e.g. 82.5.' };
    }
    case 'daysPerWeek': {
      const n = toNumber(t);
      return Number.isInteger(n) && n >= 1 && n <= 7 ? { ok: true, value: n } : { ok: false, error: 'A number from 1 to 7.' };
    }
    default:
      return t ? { ok: true, value: t.slice(0, 500) } : { ok: false, error: 'Give me a short answer so I can plan well.' };
  }
}

/** A stored profile, or null if it's missing fields (e.g. saved by an older version). */
export function asProfile(raw: unknown): CoachProfile | null {
  const p = raw as Partial<CoachProfile> | null | undefined;
  if (!p || typeof p !== 'object') return null;
  for (const step of INTRO_STEPS) {
    const v = p[step.key];
    if (v == null || v === '') return null;
  }
  return p as CoachProfile;
}

/** "28 y · 180 cm · 82.5 kg · 4 days/week" */
export function profileLine(p: CoachProfile): string {
  return `${p.age} y · ${p.heightCm} cm · ${p.weightKg} kg · ${p.daysPerWeek} ${p.daysPerWeek === 1 ? 'day' : 'days'}/week`;
}

export interface CoachDay extends PlanDayDraft {
  weekday: number;
}

export interface CoachReply {
  /** Short explanation for Adi: what changed and why. */
  summary: string;
  days: CoachDay[];
}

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
