import { describe, expect, it } from 'vitest';

import { draftMacros, draftsToLog, parsePhotoEstimate, toDrafts } from './estimate';

const reply = {
  note: 'Oil is hard to see.',
  items: [
    { name: 'White rice, cooked', grams: 182, unit: 'g', kcalPer100: 130, proteinPer100: 2.7, carbsPer100: 28, fatPer100: 0.3 },
    { name: 'Orange juice', grams: 250, unit: 'ml', kcalPer100: 45, proteinPer100: 0.7, carbsPer100: 10, fatPer100: 0.2 },
    { name: '', grams: 10, unit: 'g', kcalPer100: 1, proteinPer100: 0, carbsPer100: 0, fatPer100: 0 },
    { name: 'Bad', grams: 0, unit: 'g', kcalPer100: 1, proteinPer100: 0, carbsPer100: 0, fatPer100: 0 },
  ],
};

describe('photo estimate', () => {
  it('keeps valid items and drops broken ones', () => {
    const r = parsePhotoEstimate(reply);
    if (!r.ok) throw new Error(r.error);
    expect(r.value.items.map((i) => i.name)).toEqual(['White rice, cooked', 'Orange juice']);
    expect(r.value.items[1].unit).toBe('ml');
    expect(r.value.note).toBe('Oil is hard to see.');
  });

  it('rejects a reply without items', () => {
    expect(parsePhotoEstimate({ note: 'x' }).ok).toBe(false);
    expect(parsePhotoEstimate(null).ok).toBe(false);
  });

  it('recomputes macros when the amount is edited', () => {
    const r = parsePhotoEstimate(reply);
    if (!r.ok) throw new Error(r.error);
    const [rice] = toDrafts(r.value);
    expect(draftMacros(rice).kcal).toBe(237);
    expect(draftMacros({ ...rice, amount: '100' })).toEqual({ kcal: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3 });
  });

  it('logs only included rows and checks amounts', () => {
    const r = parsePhotoEstimate(reply);
    if (!r.ok) throw new Error(r.error);
    const drafts = toDrafts(r.value);
    const out = draftsToLog([drafts[0], { ...drafts[1], include: false }]);
    expect(out.ok && out.value.map((v) => v.amount)).toEqual([182]);
    expect(draftsToLog([{ ...drafts[0], amount: 'abc' }]).ok).toBe(false);
    expect(draftsToLog([{ ...drafts[0], amount: '150,5' }]).ok).toBe(true);
    expect(draftsToLog(drafts.map((d) => ({ ...d, include: false }))).ok).toBe(false);
  });
});
