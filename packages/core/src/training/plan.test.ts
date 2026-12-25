import { describe, expect, it } from 'vitest';

import { formatSet, formatTarget, nextSetPrefill, parsePlanDay, parseSet, volumeKg, weekdayOf } from './plan';

describe('weekdayOf', () => {
  it('maps to 1 = Monday … 7 = Sunday', () => {
    expect(weekdayOf('2026-12-14')).toBe(1);
    expect(weekdayOf('2026-12-19')).toBe(6);
    expect(weekdayOf('2026-12-20')).toBe(7);
  });
});

describe('parsePlanDay', () => {
  const row = { name: 'Bench press', sets: '4', reps: '8', weight: '60,5' };

  it('parses rows, skips blank ones and allows bodyweight', () => {
    const r = parsePlanDay(' Push ', [row, { name: '', sets: '', reps: '', weight: '' }, { name: 'Dips', sets: '3', reps: '12', weight: '' }]);
    expect(r).toEqual({
      ok: true,
      value: {
        title: 'Push',
        exercises: [
          { name: 'Bench press', sets: 4, reps: 8, weightKg: 60.5 },
          { name: 'Dips', sets: 3, reps: 12, weightKg: null },
        ],
      },
    });
  });

  it('rejects missing title, no exercises and bad numbers', () => {
    expect(parsePlanDay('', [row]).ok).toBe(false);
    expect(parsePlanDay('Push', []).ok).toBe(false);
    expect(parsePlanDay('Push', [{ ...row, sets: '2.5' }])).toEqual({ ok: false, error: 'Bench press: sets must be a whole number from 1 to 20.' });
    expect(parsePlanDay('Push', [{ ...row, name: ' ' }]).ok).toBe(false);
    expect(parsePlanDay('Push', [{ ...row, weight: 'abc' }]).ok).toBe(false);
  });
});

describe('parseSet', () => {
  it('parses reps and optional weight', () => {
    expect(parseSet('8', '62,5')).toEqual({ ok: true, reps: 8, weightKg: 62.5 });
    expect(parseSet('12', ' ')).toEqual({ ok: true, reps: 12, weightKg: null });
    expect(parseSet('', '60').ok).toBe(false);
    expect(parseSet('8', '-1').ok).toBe(false);
  });
});

describe('nextSetPrefill', () => {
  const plan = { name: 'Squat', sets: 3, reps: 5, weightKg: 100 };

  it('uses the plan target for the first set when there is no history', () => {
    expect(nextSetPrefill([], [], plan)).toEqual({ reps: '5', weight: '100' });
  });

  it('uses last time for the first set, then follows last time set by set', () => {
    const last = [{ reps: 5, weightKg: 102.5 }, { reps: 5, weightKg: 102.5 }, { reps: 8, weightKg: 80 }];
    expect(nextSetPrefill([], last, plan)).toEqual({ reps: '5', weight: '102.5' });
    expect(nextSetPrefill([{ reps: 5, weightKg: 105 }, { reps: 5, weightKg: 105 }], last, plan)).toEqual({ reps: '8', weight: '80' });
  });

  it('repeats the last set once past last time', () => {
    expect(nextSetPrefill([{ reps: 6, weightKg: 100 }], [], plan)).toEqual({ reps: '6', weight: '100' });
    expect(nextSetPrefill([], [])).toEqual({ reps: '', weight: '' });
  });
});

describe('formatting', () => {
  it('formats sets, targets and volume', () => {
    expect(formatSet({ reps: 8, weightKg: 60 })).toBe('8 × 60 kg');
    expect(formatSet({ reps: 12, weightKg: null })).toBe('12 reps');
    expect(formatTarget({ name: 'x', sets: 3, reps: 10, weightKg: null })).toBe('3 × 10');
    expect(formatTarget({ name: 'x', sets: 3, reps: 10, weightKg: 22.5 })).toBe('3 × 10 · 22.5 kg');
    expect(volumeKg([{ reps: 8, weightKg: 60 }, { reps: 10, weightKg: null }, { reps: 5, weightKg: 100 }])).toBe(980);
  });
});
