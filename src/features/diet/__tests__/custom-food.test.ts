import { EMPTY_FORM, validateCustomFood } from '../custom-food';
import { parseFoodKey } from '../food-ref';

const filled = { ...EMPTY_FORM, name: ' Owsianka babci ', kcal: '380', proteinG: '12,5', carbsG: '60', fatG: '7' };

describe('validateCustomFood', () => {
  it('parses a filled form, accepting decimal commas', () => {
    expect(validateCustomFood(filled)).toEqual({
      ok: true,
      value: { name: 'Owsianka babci', brand: null, basis: 'g', kcal: 380, proteinG: 12.5, carbsG: 60, fatG: 7 },
    });
  });

  it('requires a name and every number', () => {
    const r = validateCustomFood(EMPTY_FORM);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['carbsG', 'fatG', 'kcal', 'name', 'proteinG']);
  });

  it('rejects impossible values', () => {
    const r = validateCustomFood({ ...filled, carbsG: '80', fatG: '40' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.fatG).toMatch(/exceed/);
    expect(validateCustomFood({ ...filled, kcal: '1200' }).ok).toBe(false);
  });
});

describe('parseFoodKey', () => {
  it('parses catalogue, custom and recipe keys', () => {
    expect(parseFoodKey('off:5900000000000')).toEqual({ kind: 'catalog', source: 'off', sourceId: '5900000000000' });
    expect(parseFoodKey('user:3')).toEqual({ kind: 'custom', id: 3 });
    expect(parseFoodKey('recipe:7')).toEqual({ kind: 'recipe', id: 7 });
  });

  it('rejects malformed keys', () => {
    expect(parseFoodKey('nope')).toBeNull();
    expect(parseFoodKey('user:abc')).toBeNull();
    expect(parseFoodKey(':1')).toBeNull();
    expect(parseFoodKey('off:')).toBeNull();
  });
});

describe('kcalFromMacrosHint', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { kcalFromMacrosHint } = require('../kcal-hint') as typeof import('../kcal-hint');

  it('stays quiet when calories match or fields are missing', () => {
    expect(kcalFromMacrosHint({ kcal: '380', proteinG: '12.5', carbsG: '60', fatG: '7' })).toBeNull();
    expect(kcalFromMacrosHint({ kcal: '380', proteinG: '', carbsG: '60', fatG: '7' })).toBeNull();
  });

  it('warns on a likely typo', () => {
    expect(kcalFromMacrosHint({ kcal: '38', proteinG: '12.5', carbsG: '60', fatG: '7' })).toMatch(/about 353 kcal/);
  });
});
