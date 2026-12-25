import { describe, expect, it } from 'vitest';

import { kcalFromMacros, parseTargetForm, progressAgainst, targetToForm } from './targets';

const target = { kcal: 2400, proteinG: 160, carbsG: 260, fatG: 80 };

describe('progressAgainst', () => {
  it('computes ratio and remaining per macro', () => {
    const p = progressAgainst({ kcal: 1200, proteinG: 170, carbsG: 0, fatG: 40.25 }, target);
    expect(p.map((x) => x.key)).toEqual(['kcal', 'proteinG', 'carbsG', 'fatG']);
    expect(p[0]).toMatchObject({ ratio: 0.5, remaining: 1200 });
    expect(p[1].ratio).toBeCloseTo(1.0625);
    expect(p[1].remaining).toBe(-10);
    expect(p[3].remaining).toBe(39.8);
  });

  it('treats a zero target as no progress instead of dividing by zero', () => {
    const p = progressAgainst({ kcal: 10, proteinG: 1, carbsG: 1, fatG: 1 }, { ...target, fatG: 0 });
    expect(p[3].ratio).toBe(0);
  });
});

describe('kcalFromMacros', () => {
  it('uses 4/4/9 kcal per gram', () => {
    expect(kcalFromMacros(target)).toBe(160 * 4 + 260 * 4 + 80 * 9);
  });
});

describe('parseTargetForm', () => {
  it('parses numbers and accepts a comma decimal separator', () => {
    expect(parseTargetForm({ kcal: '2400', proteinG: '160,5', carbsG: ' 260 ', fatG: '80' })).toEqual({
      ok: true,
      value: { kcal: 2400, proteinG: 160.5, carbsG: 260, fatG: 80 },
    });
  });

  it('reports invalid fields', () => {
    const r = parseTargetForm({ kcal: '0', proteinG: '', carbsG: '-5', fatG: 'abc' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['carbsG', 'fatG', 'kcal', 'proteinG']);
  });

  it('round-trips through targetToForm', () => {
    expect(parseTargetForm(targetToForm(target))).toEqual({ ok: true, value: target });
  });
});
