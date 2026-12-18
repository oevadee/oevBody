import { addItem, EMPTY_RECIPE_FORM, formToDraft, formTotals, parseNumber, rawWeight } from '../editor';
import { ingredientGrams, recipeMatches, recipeTotals, type ResolvedIngredient } from '../macros';
import { validateRecipe } from '../repo';

jest.mock('@/db/user/client', () => ({ userDb: {} }));

const oats = { kcal: 372, proteinG: 13.5, carbsG: 58.7, fatG: 7 };
const milk = { kcal: 50, proteinG: 3.3, carbsG: 4.8, fatG: 2 };

const porridge: ResolvedIngredient[] = [
  { foodKey: 'off:1', name: 'Oats', grams: 80, per100: oats },
  { foodKey: 'off:2', name: 'Milk', grams: 300, per100: milk },
];

describe('recipeTotals', () => {
  it('sums ingredients and splits per serving', () => {
    const t = recipeTotals(porridge, 380, 2);
    expect(t.total).toEqual({ kcal: 448, proteinG: 20.7, carbsG: 61.4, fatG: 11.6 });
    expect(t.perServing).toEqual({ kcal: 224, proteinG: 10.4, carbsG: 30.7, fatG: 5.8 });
    expect(t.servingGrams).toBe(190);
    expect(t.missing).toBe(0);
  });

  it('uses the cooked weight for per-100 values', () => {
    // Same ingredients, but the dish lost water and weighs 224 g: denser per 100 g.
    const t = recipeTotals(porridge, 224, 1);
    expect(t.per100.kcal).toBe(200);
  });

  it('falls back to raw ingredient weight and 1 serving for bad input', () => {
    const t = recipeTotals(porridge, 0, 0);
    expect(t.servingGrams).toBe(380);
    expect(t.perServing.kcal).toBe(448);
  });

  it('counts missing foods as zero and reports them', () => {
    const t = recipeTotals([...porridge, { foodKey: 'off:404', name: '?', grams: 50, per100: null }], 430, 1);
    expect(t.total.kcal).toBe(448);
    expect(t.missing).toBe(1);
  });
});

describe('ingredientGrams', () => {
  it('ignores invalid amounts', () => {
    expect(ingredientGrams([{ grams: 80 }, { grams: Number.NaN }, { grams: 20.25 }])).toBe(100.3);
  });
});

describe('recipeMatches', () => {
  it('matches word prefixes, ignoring Polish accents', () => {
    expect(recipeMatches('Owsianka malinowa', 'owsi mal')).toBe(true);
    expect(recipeMatches('Gołąbki', 'golab')).toBe(true);
    expect(recipeMatches('Owsianka', 'kanapka')).toBe(false);
    expect(recipeMatches('Owsianka', '  ')).toBe(false);
  });
});

describe('validateRecipe', () => {
  it('accepts a complete draft', () => {
    expect(validateRecipe({ name: 'P', totalGrams: 380, servings: 2, items: [{ foodKey: 'off:1', grams: 80 }] })).toEqual([]);
  });
  it('lists problems', () => {
    expect(validateRecipe({ name: ' ', totalGrams: 0, servings: 1, items: [] })).toHaveLength(3);
  });
});

describe('recipe editor form', () => {
  const oatsItem = { foodKey: 'off:1', name: 'Oats', per100: oats };
  const milkItem = { foodKey: 'off:2', name: 'Milk', per100: milk };

  it('parses comma decimals and rejects junk', () => {
    expect(parseNumber('1,5')).toBe(1.5);
    expect(parseNumber(' 80 ')).toBe(80);
    expect(parseNumber('')).toBeNaN();
    expect(parseNumber('1a')).toBeNaN();
  });

  it('builds a draft, defaulting finished weight to the ingredients', () => {
    let f = addItem(EMPTY_RECIPE_FORM, oatsItem, '80');
    f = addItem(f, milkItem, '300');
    f = addItem(f, oatsItem); // duplicate ignored
    f = { ...f, name: 'Porridge', servings: '2' };
    expect(rawWeight(f)).toBe(380);
    expect(formToDraft(f)).toEqual({
      name: 'Porridge',
      servings: 2,
      totalGrams: 380,
      items: [
        { foodKey: 'off:1', grams: 80 },
        { foodKey: 'off:2', grams: 300 },
      ],
    });
    expect(formTotals(f).perServing.kcal).toBe(224);
    expect(formToDraft({ ...f, totalGrams: '224' }).totalGrams).toBe(224);
  });
});
