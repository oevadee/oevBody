import { expect, it } from 'vitest';

import { streak } from './streak';

it('counts the days in a row up to today, over the end of a month', () => {
  expect(streak(['2026-12-02', '2026-12-01', '2026-11-30', '2026-11-28'], '2026-12-02')).toBe(3);
});

it('goes on while today is still empty, and ends after a missed day', () => {
  expect(streak(['2026-12-01', '2026-11-30'], '2026-12-02')).toBe(2);
  expect(streak(['2026-11-30'], '2026-12-02')).toBe(0);
  expect(streak([], '2026-12-02')).toBe(0);
});
