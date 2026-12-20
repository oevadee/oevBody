import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * expo-router's <Link asChild> flattens styles through a Slot; in release builds a child's
 * style array is dropped, so buttons lose their background (seen on device, Dec 2026).
 * Keep styled buttons as Pressable + router.push, or pass a single style object.
 */
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return f === '__tests__' ? [] : files(p);
    return p.endsWith('.tsx') ? [p] : [];
  });
}

it('never gives a <Link asChild> child an array or function style', () => {
  const offenders: string[] = [];
  for (const file of files(join(__dirname, '..'))) {
    const src = readFileSync(file, 'utf8');
    const re = /<Link\b[^>]*\basChild\b[^>]*>\s*<(\w+)([^>]*)>/g;
    for (const m of src.matchAll(re)) {
      if (/style=\{\s*(\[|\()/.test(m[2])) offenders.push(`${file}: <${m[1]}>`);
    }
  }
  expect(offenders).toEqual([]);
});
