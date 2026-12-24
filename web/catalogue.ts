import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

import type { Plugin } from 'vite';

const FILE = 'catalogue.json';

/** One food: key, name, brand, basis, kcal, protein, carbs, fat, quality flags, servings. See src/data/catalogue.ts. */
function readCatalogue(): string {
  const db = new DatabaseSync(fileURLToPath(new URL('../assets/db/foods.db', import.meta.url)), { readOnly: true });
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

/** Serves the food catalogue of the iPhone app, so that both search the same foods. */
export function catalogue(): Plugin {
  return {
    name: 'food-catalogue',
    configureServer(server) {
      server.middlewares.use(`/${FILE}`, (_request, response) => {
        response.setHeader('Content-Type', 'application/json');
        response.end(readCatalogue());
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: FILE, source: readCatalogue() });
    },
  };
}
