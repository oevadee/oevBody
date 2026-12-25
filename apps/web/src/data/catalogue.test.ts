import { expect, test } from 'vitest';

import { makeCatalogue, matches } from './catalogue';

const food = (key: string, name: string, brand = '') => [key, name, brand, 'g', 100, 1, 2, 3, '', []] as Parameters<typeof makeCatalogue>[0][number];
const catalogue = makeCatalogue([
  food('1', 'Masło orzechowe', 'Sante'),
  food('2', 'Ciastka z masłem'),
  food('3', 'Masło', 'Łaciate'),
  food('4', 'Margaryna', 'Masłowski'),
]);
const names = (query: string) => catalogue.search(query).map((f) => f.name);

test('finds Polish names without Polish letters, the best first', () => {
  expect(names('maslo')).toEqual(['Masło', 'Masło orzechowe', 'Margaryna']);
});
test('finds a word by its start, in the name and the brand', () => {
  expect(names('mas lac')).toEqual(['Masło']);
  expect(names('aslo')).toEqual([]);
});
test('finds nothing for nothing', () => expect(names('  ')).toEqual([]));
test('own foods match the same way', () => {
  expect(matches('Owsianka malinowa', 'owsi mal')).toBe(true);
  expect(matches('Owsianka malinowa', 'lina')).toBe(false);
  expect(matches('Owsianka malinowa', '')).toBe(true);
});
