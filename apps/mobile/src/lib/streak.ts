import { addDays } from './date';

/** How many days in a row are in `days`, up to today. Today may still be empty, so yesterday counts on. */
export function streak(days: Iterable<string>, today: string): number {
  const known = new Set(days);
  let day = known.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (known.has(day)) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
}
