import { dayKey } from '@oevbody/core/date';
import { foldForSearch } from '@oevbody/core/food/fold';
import { macrosForAmount, sumMacros, ZERO_MACROS } from '@oevbody/core/food/macros';

import { buildFtsQuery } from '../search';

const oats = { kcal: 372, proteinG: 13.5, carbsG: 58.7, fatG: 7 };

describe('macrosForAmount', () => {
  it('scales per-100 values to the amount', () => {
    expect(macrosForAmount(oats, 50)).toEqual({ kcal: 186, proteinG: 6.8, carbsG: 29.4, fatG: 3.5 });
  });

  it('returns zeros for empty, zero or invalid amounts', () => {
    expect(macrosForAmount(oats, 0)).toEqual(ZERO_MACROS);
    expect(macrosForAmount(oats, -10)).toEqual(ZERO_MACROS);
    expect(macrosForAmount(oats, Number.NaN)).toEqual(ZERO_MACROS);
  });
});

describe('sumMacros', () => {
  it('adds entries and rounds away float noise', () => {
    const total = sumMacros([
      { kcal: 100, proteinG: 0.1, carbsG: 0.2, fatG: 1 },
      { kcal: 50.4, proteinG: 0.2, carbsG: 0.1, fatG: 2 },
    ]);
    expect(total).toEqual({ kcal: 150, proteinG: 0.3, carbsG: 0.3, fatG: 3 });
  });

  it('is zero for no entries', () => {
    expect(sumMacros([])).toEqual(ZERO_MACROS);
  });
});

describe('foldForSearch', () => {
  it('folds Polish letters, including ł', () => {
    expect(foldForSearch('Masło Żółte Ćma')).toBe('maslo zolte cma');
  });
});

describe('buildFtsQuery', () => {
  it('makes every word a prefix match', () => {
    expect(buildFtsQuery('Jog  nat')).toBe('"jog"* "nat"*');
  });

  it('folds diacritics and drops FTS syntax characters', () => {
    expect(buildFtsQuery('twaróg "półtłusty" OR*')).toBe('"twarog"* "poltlusty"* "or"*');
  });

  it('returns null when there is nothing to search', () => {
    expect(buildFtsQuery('  ')).toBeNull();
    expect(buildFtsQuery('***')).toBeNull();
  });
});

describe('dayKey', () => {
  it('formats the local date', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});
