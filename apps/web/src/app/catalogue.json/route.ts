import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** Made once, by the build. */
export const dynamic = 'force-static';

/** One food: key, name, brand, basis, kcal, protein, carbs, fat, quality flags, servings. See data/catalogue.ts. */
function readCatalogue(): string {
  const db = new DatabaseSync(join(process.cwd(), '../mobile/assets/db/foods.db'), { readOnly: true });
  const servings = new Map<number, [string, number][]>();
  for (const s of db.prepare('SELECT food_id, label, grams FROM serving ORDER BY is_default DESC, grams').all()) {
    const list = servings.get(Number(s.food_id)) ?? [];
    list.push([String(s.label), Number(s.grams)]);
    servings.set(Number(s.food_id), list);
  }
  const foods = db
    .prepare('SELECT id, source, source_id, name, brand, basis, kcal, protein_g, carbs_g, fat_g, quality_flags FROM food ORDER BY id')
    .all()
    .map((f) => [
      `${f.source}:${f.source_id}`, f.name, f.brand ?? '', f.basis, f.kcal, f.protein_g, f.carbs_g, f.fat_g, f.quality_flags,
      servings.get(Number(f.id)) ?? [],
    ]);
  db.close();
  return JSON.stringify(foods);
}

/** The food catalogue of the iPhone app, so that both search the same foods. */
export function GET() {
  return new Response(readCatalogue(), { headers: { 'Content-Type': 'application/json' } });
}
