/** The food and training on this phone, read and written in the shape of the account. */
import { asProfile } from '@oevbody/core/coach/coach';
import { dayKey } from '@oevbody/core/date';
import type { Fields, Table } from '@oevbody/core/sync/rows';


/** user.db without waiting, so that nothing can change between reading and writing. */
export type Sql = {
  all: <T>(query: string, params?: (string | number | null)[]) => T[];
  run: (query: string, params?: (string | number | null)[]) => void;
  /** All or nothing. */
  transaction: (work: () => void) => void;
};

export type LocalRow<T extends Table = Table> = {
  /** Known by its day or weekday in the account too. Everything else gets an id there, and has `localId` here. */
  id?: string;
  localId?: number;
  createdAt: number;
  fields: Fields[T];
};

/** What oevDB takes for a name. */
const NAME = 200;
const text = (value: string, fallback: string) => value.trim().slice(0, NAME) || fallback;
const ms = (seconds: number) => seconds * 1000;
const seconds = (time: number) => Math.floor(time / 1000);

/** "user:5" is only true on this phone. In the account it is "user:<the id there>". */
function toCloudKey(db: Sql, key: string): string {
  const [, prefix, id] = /^(user|recipe):(\d+)$/.exec(key) ?? [];
  if (!prefix) return key;
  const [known] = db.all<{ id: string }>('SELECT id FROM sync_row WHERE kind = ? AND local_id = ?', [prefix === 'user' ? 'foods' : 'recipes', Number(id)]);
  // Deleted before this phone synced. The number may be another food on another phone.
  return `${prefix}:${known?.id ?? `gone-${id}`}`;
}

/** A key that this phone does not know stays as it is, and shows as a food that is gone. */
function toLocalKey(db: Sql, key: string): string {
  const [, prefix, id] = /^(user|recipe):(.+)$/.exec(key) ?? [];
  if (!prefix || !id) return key;
  const [known] = db.all<{ localId: number | null }>('SELECT local_id AS localId FROM sync_row WHERE kind = ? AND id = ?', [prefix === 'user' ? 'foods' : 'recipes', id]);
  return known?.localId ? `${prefix}:${known.localId}` : key;
}

type Local<T extends Table> = {
  read: (db: Sql) => LocalRow<T>[];
  /** Makes or changes a row. `localId` is the one it has or had here. Answers with the one it has now. */
  write: (db: Sql, id: string, fields: Fields[T], localId: number | null, createdAt: number) => number | null;
  remove: (db: Sql, id: string, localId: number | null) => void;
};

/** Changes the row with this id, or makes it. An id that was given up is taken again, as other rows may name it. */
function put(db: Sql, table: string, localId: number | null, values: Record<string, string | number | null>, onlyNew: Record<string, string | number | null> = {}): number {
  const columns = Object.keys(values);
  if (localId !== null && db.all(`SELECT id FROM ${table} WHERE id = ?`, [localId]).length) {
    db.run(`UPDATE ${table} SET ${columns.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, [...Object.values(values), localId]);
    return localId;
  }
  const all = { id: localId, ...values, ...onlyNew };
  const names = Object.keys(all);
  return db.all<{ id: number }>(`INSERT INTO ${table} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')}) RETURNING id`, Object.values(all))[0]!.id;
}

const removeFrom = (table: string) => (db: Sql, _id: string, localId: number | null) => {
  if (localId !== null) db.run(`DELETE FROM ${table} WHERE id = ?`, [localId]);
};

function groupBy<T, K>(rows: T[], key: (row: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const row of rows) groups.set(key(row), [...(groups.get(key(row)) ?? []), row]);
  return groups;
}

export const LOCAL: { [T in Table]: Local<T> } = {
  foods: {
    read: (db) =>
      db
        .all<Fields['foods'] & { id: number; created_at: number }>('SELECT id, name, brand, basis, kcal, protein_g, carbs_g, fat_g, created_at FROM custom_food ORDER BY id')
        .map(({ id, created_at, ...f }) => ({ localId: id, createdAt: ms(created_at), fields: { ...f, name: text(f.name, 'Food'), brand: f.brand?.slice(0, NAME) || null } })),
    write: (db, _id, { name, brand, basis, kcal, protein_g, carbs_g, fat_g }, localId, createdAt) =>
      put(db, 'custom_food', localId, { name, brand, basis, kcal, protein_g, carbs_g, fat_g }, { created_at: seconds(createdAt) }),
    remove: removeFrom('custom_food'),
  },

  recipes: {
    read: (db) => {
      const items = groupBy(
        db.all<{ recipe_id: number; food_key: string; grams: number }>('SELECT recipe_id, food_key, grams FROM recipe_item ORDER BY id'),
        (item) => item.recipe_id,
      );
      return db
        .all<{ id: number; name: string; total_grams: number; servings: number; created_at: number }>('SELECT id, name, total_grams, servings, created_at FROM recipe ORDER BY id')
        .map((r) => ({
          localId: r.id,
          createdAt: ms(r.created_at),
          fields: {
            name: text(r.name, 'Recipe'), total_grams: r.total_grams, servings: r.servings,
            items: (items.get(r.id) ?? []).map((i) => ({ foodKey: toCloudKey(db, i.food_key), grams: i.grams })),
          },
        }));
    },
    write: (db, _id, { name, total_grams, servings, items }, localId, createdAt) => {
      const id = put(db, 'recipe', localId, { name, total_grams, servings }, { created_at: seconds(createdAt) });
      db.run('DELETE FROM recipe_item WHERE recipe_id = ?', [id]);
      for (const { foodKey, grams } of items) db.run('INSERT INTO recipe_item (recipe_id, food_key, grams) VALUES (?, ?, ?)', [id, toLocalKey(db, foodKey), grams]);
      return id;
    },
    remove: removeFrom('recipe'),
  },

  meals: {
    read: (db) =>
      db
        .all<Fields['meals'] & { id: number; created_at: number }>('SELECT id, date, meal, food_key, name, grams, unit, kcal, protein_g, carbs_g, fat_g, created_at FROM meal_log ORDER BY id')
        .map(({ id, created_at, ...m }) => ({
          localId: id, createdAt: ms(created_at), fields: { ...m, name: text(m.name, 'Food'), food_key: m.food_key && toCloudKey(db, m.food_key) },
        })),
    write: (db, _id, { date, meal, food_key, name, grams, unit, kcal, protein_g, carbs_g, fat_g }, localId, createdAt) => {
      const key = food_key && toLocalKey(db, food_key);
      const recipe = Number(/^recipe:(\d+)$/.exec(key ?? '')?.[1] ?? 0);
      const recipe_id = db.all('SELECT id FROM recipe WHERE id = ?', [recipe]).length ? recipe : null;
      return put(db, 'meal_log', localId, { date, meal, food_key: key, recipe_id, name, grams, unit, kcal, protein_g, carbs_g, fat_g }, { created_at: seconds(createdAt) });
    },
    remove: removeFrom('meal_log'),
  },

  targets: {
    read: (db) =>
      db
        .all<Fields['targets'] & { effective_from: string }>('SELECT effective_from, kcal, protein_g, carbs_g, fat_g FROM daily_target ORDER BY effective_from')
        .map(({ effective_from, ...fields }) => ({ id: effective_from, createdAt: 1, fields })),
    write: (db, id, { kcal, protein_g, carbs_g, fat_g }) => {
      db.run('DELETE FROM daily_target WHERE effective_from = ?', [id]);
      db.run('INSERT INTO daily_target (effective_from, kcal, protein_g, carbs_g, fat_g) VALUES (?, ?, ?, ?, ?)', [id, kcal, protein_g, carbs_g, fat_g]);
      return null;
    },
    remove: (db, id) => db.run('DELETE FROM daily_target WHERE effective_from = ?', [id]),
  },

  plan_days: {
    read: (db) => {
      const exercises = groupBy(
        db.all<{ plan_day_id: number; name: string; sets: number; reps: number; weightKg: number | null }>(
          'SELECT plan_day_id, name, sets, reps, weight_kg AS weightKg FROM plan_exercise ORDER BY position, id',
        ),
        (e) => e.plan_day_id,
      );
      return db
        .all<{ id: number; weekday: number; title: string }>('SELECT id, weekday, title FROM plan_day ORDER BY weekday')
        .map((day) => ({
          id: String(day.weekday),
          createdAt: 1,
          fields: { title: text(day.title, 'Workout'), exercises: (exercises.get(day.id) ?? []).map(({ name, sets, reps, weightKg }) => ({ name, sets, reps, weightKg })) },
        }));
    },
    write: (db, id, { title, exercises }) => {
      db.run('DELETE FROM plan_day WHERE weekday = ?', [Number(id)]);
      const day = put(db, 'plan_day', null, { weekday: Number(id), title });
      exercises.forEach((e, position) =>
        db.run('INSERT INTO plan_exercise (plan_day_id, position, name, sets, reps, weight_kg) VALUES (?, ?, ?, ?, ?, ?)', [day, position, e.name, e.sets, e.reps, e.weightKg]),
      );
      return null;
    },
    remove: (db, id) => db.run('DELETE FROM plan_day WHERE weekday = ?', [Number(id)]),
  },

  workouts: {
    read: (db) =>
      db
        .all<{ id: number; date: string; title: string; ref: string | null; started_at: number; finished_at: number | null }>(
          'SELECT id, date, title, planned_session_ref AS ref, started_at, finished_at FROM workout_session ORDER BY id',
        )
        .map((w) => ({
          localId: w.id,
          createdAt: ms(w.started_at),
          fields: {
            date: w.date || dayKey(new Date(ms(w.started_at))), title: text(w.title, 'Workout'), weekday: Number(/^day:([1-7])$/.exec(w.ref ?? '')?.[1] ?? 0) || null,
            finished_at: w.finished_at === null ? null : ms(w.finished_at),
          },
        })),
    write: (db, _id, { date, title, weekday, finished_at }, localId, createdAt) =>
      put(
        db, 'workout_session', localId,
        { date, title, planned_session_ref: weekday ? `day:${weekday}` : null, finished_at: finished_at === null ? null : seconds(finished_at) },
        { started_at: seconds(createdAt) },
      ),
    remove: removeFrom('workout_session'),
  },

  sets: {
    read: (db) =>
      db
        .all<{ id: number; workout: string; exercise: string; reps: number | null; weight_kg: number | null; started_at: number }>(
          `SELECT s.id, r.id AS workout, s.exercise_id AS exercise, s.reps, s.weight_kg, w.started_at FROM set_log s
           JOIN workout_session w ON w.id = s.session_id JOIN sync_row r ON r.kind = 'workouts' AND r.local_id = s.session_id ORDER BY s.id`,
        )
        // No time of its own here, and the order counts.
        .map((s, i) => ({ localId: s.id, createdAt: ms(s.started_at) + i, fields: { workout_id: s.workout, exercise: text(s.exercise, 'Exercise'), reps: s.reps, weight_kg: s.weight_kg } })),
    write: (db, _id, { workout_id, exercise, reps, weight_kg }, localId) => {
      const [workout] = db.all<{ id: number }>("SELECT w.id FROM workout_session w JOIN sync_row r ON r.kind = 'workouts' AND r.local_id = w.id WHERE r.id = ?", [workout_id]);
      if (!workout) return null; // Its workout was deleted here, so this set goes too.
      const [last] = db.all<{ next: number }>('SELECT coalesce(max(set_index) + 1, 0) AS next FROM set_log WHERE session_id = ? AND exercise_id = ?', [workout.id, exercise]);
      return put(db, 'set_log', localId, { session_id: workout.id, exercise_id: exercise, reps, weight_kg }, { set_index: last!.next });
    },
    remove: removeFrom('set_log'),
  },

  coach_profiles: {
    read: (db) => {
      const [last] = db.all<{ json: string; created_at: number }>('SELECT plan_json AS json, created_at FROM program ORDER BY id DESC LIMIT 1');
      const profile = last && asProfile(JSON.parse(last.json)?.profile);
      return profile ? [{ id: 'me', createdAt: ms(last.created_at), fields: { profile } }] : [];
    },
    // The newest program holds what the coach knows. The plan itself is in plan_day.
    write: (db, _id, { profile }) => {
      db.run('INSERT INTO program (goal, start_date, weeks, days_per_week, plan_json) VALUES (?, ?, 1, ?, ?)', [
        profile.goal, dayKey(), profile.daysPerWeek, JSON.stringify({ profile, reply: { summary: '', days: [] } }),
      ]);
      return null;
    },
    // Without WHERE, SQLite tells no listener, and the screens would keep the old profile.
    remove: (db) => db.run('DELETE FROM program WHERE true'),
  },
};

/** Where changes on this phone come from. */
export const LOCAL_TABLES = new Set([
  'custom_food', 'recipe', 'recipe_item', 'meal_log', 'daily_target', 'plan_day', 'plan_exercise', 'workout_session', 'set_log', 'program',
]);
