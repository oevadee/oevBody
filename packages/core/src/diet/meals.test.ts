import { describe, expect, it } from 'vitest';

import { addDays, dayLabel, isDayKey, parseDayKey } from '../date';

import { defaultMeal, groupByMeal, isMeal, mealSummary } from './meals';

describe('dates', () => {
  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('labels nearby days', () => {
    expect(dayLabel('2026-12-18', '2026-12-18')).toBe('Today');
    expect(dayLabel('2026-12-17', '2026-12-18')).toBe('Yesterday');
    expect(dayLabel('2026-12-19', '2026-12-18')).toBe('Tomorrow');
  });

  it('parses and validates day keys', () => {
    expect(parseDayKey('2026-01-05').getDate()).toBe(5);
    expect(isDayKey('2026-01-05')).toBe(true);
    expect(isDayKey('5.1.2026')).toBe(false);
    expect(isDayKey(undefined)).toBe(false);
  });
});

describe('meals', () => {
  it('picks a meal from the hour', () => {
    expect(defaultMeal(7)).toBe('breakfast');
    expect(defaultMeal(13)).toBe('lunch');
    expect(defaultMeal(16)).toBe('snack');
    expect(defaultMeal(19)).toBe('dinner');
    expect(defaultMeal(23)).toBe('snack');
  });

  it('groups entries in meal order and keeps empty meals', () => {
    const groups = groupByMeal([
      { id: 1, meal: 'dinner' as const },
      { id: 2, meal: 'breakfast' as const },
      { id: 3, meal: 'breakfast' as const },
    ]);
    expect(groups.map((g) => [g.meal, g.entries.map((e) => e.id)])).toEqual([
      ['breakfast', [2, 3]],
      ['lunch', []],
      ['dinner', [1]],
      ['snack', []],
    ]);
  });

  it('validates meal names', () => {
    expect(isMeal('lunch')).toBe(true);
    expect(isMeal('brunch')).toBe(false);
  });
});

describe('meal tiles', () => {
  it('summarises a meal for its tile', () => {
    expect(mealSummary([])).toEqual({ count: 'Nothing yet', names: 'No food logged' });
    expect(mealSummary([{ name: 'Banana' }])).toEqual({ count: '1 item', names: 'Banana' });
    expect(mealSummary([{ name: 'Oats' }, { name: 'Skyr' }])).toEqual({ count: '2 items', names: 'Oats, Skyr' });
  });
});
