import { describe, expect, it } from 'vitest';

import { asProfile, historyToText, INTRO_STEPS, parseCoachReply, parseIntroAnswer, planToText, profileLine } from './coach';

describe('historyToText', () => {
  it('groups sets by exercise, one line per workout', () => {
    const text = historyToText([
      {
        date: '2026-12-15',
        title: 'Push',
        sets: [
          { exercise: 'Bench press', reps: 8, weightKg: 60 },
          { exercise: 'Bench press', reps: 6, weightKg: 62.5 },
          { exercise: 'Dips', reps: 12, weightKg: null },
        ],
      },
      { date: '2026-12-16', title: 'Empty', sets: [] },
    ]);
    expect(text).toBe('2026-12-15 Push: Bench press 8×60, 6×62.5; Dips 12');
  });

  it('says so when nothing is logged', () => {
    expect(historyToText([])).toBe('(no workouts logged yet)');
  });
});

describe('planToText', () => {
  it('lists days in weekday order', () => {
    expect(
      planToText([
        { weekday: 4, title: 'Legs', exercises: [{ name: 'Squat', sets: 5, reps: 5, weightKg: 100 }] },
        { weekday: 1, title: 'Push', exercises: [{ name: 'Push-up', sets: 3, reps: 15, weightKg: null }] },
      ]),
    ).toBe('Day 1 – Push: Push-up 3×15 (bodyweight)\nDay 4 – Legs: Squat 5×5 @ 100 kg');
  });
});

describe('parseIntroAnswer', () => {
  it('parses numbers with a comma and rejects silly values', () => {
    expect(parseIntroAnswer('weightKg', '82,5')).toEqual({ ok: true, value: 82.5 });
    expect(parseIntroAnswer('heightCm', '180')).toEqual({ ok: true, value: 180 });
    expect(parseIntroAnswer('age', 'abc').ok).toBe(false);
    expect(parseIntroAnswer('daysPerWeek', '8').ok).toBe(false);
  });

  it('needs some text for free answers', () => {
    expect(parseIntroAnswer('goal', '  Get strong ')).toEqual({ ok: true, value: 'Get strong' });
    expect(parseIntroAnswer('diet', ' ').ok).toBe(false);
  });
});

describe('asProfile', () => {
  const full = { goal: 'Strength', age: 30, heightCm: 180, weightKg: 80, lifestyle: 'Desk', diet: 'Normal', daysPerWeek: 3, notes: 'none' };

  it('accepts a full profile and formats it', () => {
    const p = asProfile(full);
    expect(p).toEqual(full);
    expect(profileLine(p!)).toBe('30 y · 180 cm · 80 kg · 3 days/week');
  });

  it('treats an older profile without body stats as missing', () => {
    expect(asProfile({ goal: 'Strength', daysPerWeek: 3, notes: '' })).toBeNull();
    expect(asProfile(undefined)).toBeNull();
  });

  it('asks a question for every profile field', () => {
    expect(INTRO_STEPS.map((s) => s.key).sort()).toEqual(Object.keys(full).sort());
  });
});

describe('parseCoachReply', () => {
  const day = { weekday: 3, title: ' Pull ', exercises: [{ name: 'Row', sets: 4, reps: 8, weightKg: 50 }, { name: 'Pull-up', sets: 3, reps: 6, weightKg: null }] };

  it('accepts a valid plan and sorts days', () => {
    const r = parseCoachReply({ summary: ' Added rows. ', days: [day, { ...day, weekday: 1, title: 'Push' }] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.summary).toBe('Added rows.');
    expect(r.value.days.map((d) => d.weekday)).toEqual([1, 3]);
    expect(r.value.days[1]).toEqual({ weekday: 3, title: 'Pull', exercises: day.exercises });
  });

  it('rejects duplicate weekdays, bad numbers and empty plans', () => {
    expect(parseCoachReply({ summary: '', days: [day, day] }).ok).toBe(false);
    expect(parseCoachReply({ summary: '', days: [{ ...day, weekday: 8 }] }).ok).toBe(false);
    expect(parseCoachReply({ summary: '', days: [{ ...day, exercises: [{ name: 'Row', sets: 0, reps: 8, weightKg: null }] }] }).ok).toBe(false);
    expect(parseCoachReply({ summary: '', days: [] }).ok).toBe(false);
    expect(parseCoachReply(null).ok).toBe(false);
  });
});
