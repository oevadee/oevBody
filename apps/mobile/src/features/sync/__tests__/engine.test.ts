import { stampOf, TABLES, type AnyRow, type Table } from '@oevbody/core/sync/rows';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

import { noteChanges, PAGE, Refused, sync, type Cloud, type Plan, type SyncOptions } from '../engine';
import type { Sql } from '../local';

/** Behaves as oevDB does: the newest version of a row wins, and each accepted one gets the next rev. */
function fakeCloud() {
  const tables = Object.fromEntries(TABLES.map((t) => [t, new Map<string, AnyRow>()])) as Record<Table, Map<string, AnyRow>>;
  let rev = 0;
  const cloud: Cloud = {
    pull: async (table, after) =>
      [...tables[table].values()].filter((r) => r.rev > after).sort((a, b) => a.rev - b.rev).slice(0, PAGE).map((r) => structuredClone(r)),
    push: async (table, rows) => {
      if (rows.some((r) => (r as AnyRow).name === 'Refuse me' || (table === 'sets' && !(r as AnyRow).workout_id))) throw new Refused();
      for (const row of rows as AnyRow[]) {
        const old = tables[table].get(row.id);
        if (!old || stampOf(row) > stampOf(old)) tables[table].set(row.id, { ...structuredClone(row), rev: ++rev });
      }
    },
  };
  const live = (table: Table) => [...tables[table].values()].filter((r) => r.deleted_at === null);
  /** As the web app saves. */
  const save = (table: Table, id: string, fields: object, at: number, deleted = false) =>
    cloud.push(table, [{ ...fields, id, created_at: at, updated_at: at, deleted_at: deleted ? at : null } as unknown as AnyRow]);
  return { ...cloud, tables, live, save };
}

const DRIZZLE = `${__dirname}/../../../../drizzle`;
let cloud: ReturnType<typeof fakeCloud>;
let clock: number;
let ids: number;

/** A phone with the real tables. */
function phone(plan: Plan = 'phone') {
  const file = new DatabaseSync(':memory:');
  file.exec('PRAGMA foreign_keys = ON;');
  for (const name of readdirSync(DRIZZLE).filter((n) => n.endsWith('.sql')).sort()) file.exec(readFileSync(`${DRIZZLE}/${name}`, 'utf8'));
  const db: Sql = {
    all: <T>(query: string, params: (string | number | null)[] = []) => file.prepare(query).all(...params) as T[],
    run: (query, params = []) => void file.prepare(query).run(...params),
    transaction: (work) => {
      file.exec('BEGIN');
      try {
        work();
        file.exec('COMMIT');
      } catch (error) {
        file.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const choosePlan = jest.fn(async () => plan);
  const run = (options: Partial<SyncOptions> = {}) => sync({ db, cloud, account: 'adi', choosePlan, newId: () => `id-${++ids}`, now: () => (clock += 1000), ...options });
  const food = (name: string) => db.all<{ id: number }>("INSERT INTO custom_food (name, basis, kcal, protein_g, carbs_g, fat_g) VALUES (?, 'g', 100, 1, 2, 3) RETURNING id", [name])[0]!.id;
  const recipe = (name: string, key: string) => {
    const { id } = db.all<{ id: number }>('INSERT INTO recipe (name, total_grams) VALUES (?, 200) RETURNING id', [name])[0]!;
    db.run('INSERT INTO recipe_item (recipe_id, food_key, grams) VALUES (?, ?, 50)', [id, key]);
    return id;
  };
  const meal = (name: string, key: string | null, recipeId: number | null = null) =>
    db.all<{ id: number }>("INSERT INTO meal_log (date, meal, food_key, recipe_id, name, grams, kcal, protein_g, carbs_g, fat_g) VALUES ('2026-12-24', 'lunch', ?, ?, ?, 100, 100, 1, 2, 3) RETURNING id", [key, recipeId, name])[0]!.id;
  const planDay = (weekday: number, title: string) => {
    const { id } = db.all<{ id: number }>('INSERT INTO plan_day (weekday, title) VALUES (?, ?) RETURNING id', [weekday, title])[0]!;
    db.run("INSERT INTO plan_exercise (plan_day_id, position, name, sets, reps, weight_kg) VALUES (?, 0, 'Back squat', 3, 8, 60)", [id]);
  };
  const workout = (title: string) => db.all<{ id: number }>("INSERT INTO workout_session (date, title, planned_session_ref, started_at) VALUES ('2026-12-24', ?, 'day:4', 1766500000) RETURNING id", [title])[0]!.id;
  const set = (session: number, reps: number, index: number) => db.run("INSERT INTO set_log (session_id, exercise_id, set_index, reps, weight_kg) VALUES (?, 'Back squat', ?, ?, 60)", [session, index, reps]);
  const names = (table: string, column = 'name') => db.all<{ v: string }>(`SELECT ${column} AS v FROM ${table} ORDER BY 1`).map((r) => r.v);
  const waiting = () => db.all('SELECT id FROM sync_row WHERE is_waiting = 1').length;
  return { db, sync: run, choosePlan, food, recipe, meal, planDay, workout, set, names, waiting };
}

beforeEach(() => {
  cloud = fakeCloud();
  clock = 1_800_000_000_000;
  ids = 0;
});

it('brings everything to another phone, with its own ids', async () => {
  const a = phone();
  const food = a.food('Bread');
  const recipe = a.recipe('Sandwich', `user:${food}`);
  a.meal('Sandwich', `recipe:${recipe}`, recipe);
  a.db.run("INSERT INTO daily_target (effective_from, kcal, protein_g, carbs_g, fat_g) VALUES ('2026-12-01', 2200, 150, 230, 70)");
  a.planDay(4, 'Legs');
  const workout = a.workout('Legs');
  [8, 7, 6].forEach((reps, i) => a.set(workout, reps, i));
  const profile = { goal: 'Strong', age: 30, heightCm: 180, weightKg: 80, lifestyle: 'x', diet: 'x', daysPerWeek: 3, notes: 'none' };
  a.db.run("INSERT INTO program (goal, start_date, weeks, days_per_week, plan_json) VALUES ('Strong', '2026-12-01', 1, 3, ?)", [JSON.stringify({ profile })]);
  await a.sync();
  expect(a.waiting()).toBe(0);
  expect(cloud.live('recipes')[0]).toMatchObject({ items: [{ foodKey: `user:${cloud.live('foods')[0]!.id}`, grams: 50 }] });

  const b = phone();
  b.food('Something of its own');
  await b.sync();
  expect(b.db.all('SELECT food_key FROM recipe_item')).toEqual([{ food_key: 'user:2' }]);
  expect(b.db.all('SELECT food_key, recipe_id FROM meal_log')).toEqual([{ food_key: 'recipe:1', recipe_id: 1 }]);
  expect(b.db.all('SELECT kcal FROM daily_target')).toEqual([{ kcal: 2200 }]);
  expect(b.db.all('SELECT title, name FROM plan_day JOIN plan_exercise ON plan_day_id = plan_day.id')).toEqual([{ title: 'Legs', name: 'Back squat' }]);
  expect(b.db.all('SELECT reps, set_index FROM set_log ORDER BY set_index')).toEqual([{ reps: 8, set_index: 0 }, { reps: 7, set_index: 1 }, { reps: 6, set_index: 2 }]);
  expect(JSON.parse(b.names('program', 'plan_json')[0]!).profile).toEqual(profile);

  // Nothing is left to say.
  await a.sync();
  const push = jest.spyOn(cloud, 'push');
  for (const p of [a, b, a, b]) await p.sync();
  expect(push).not.toHaveBeenCalled();
  expect(a.names('custom_food')).toEqual(b.names('custom_food'));
});

it('takes changes and deletions along, both ways', async () => {
  const a = phone();
  const b = phone();
  const bread = a.food('Bread');
  const workout = a.workout('Legs');
  a.set(workout, 8, 0);
  a.meal('Bread', `user:${bread}`);
  await a.sync();
  await b.sync();
  b.db.run("UPDATE meal_log SET meal = 'dinner'");
  b.db.run('DELETE FROM workout_session');
  b.db.run('DELETE FROM custom_food');
  await b.sync();
  await a.sync();
  expect(a.names('meal_log', 'meal')).toEqual(['dinner']);
  expect(a.names('workout_session', 'title')).toEqual([]);
  expect(a.names('set_log', 'reps')).toEqual([]);
  expect(a.names('custom_food')).toEqual([]);
  // The meal still knows which food it was.
  expect(a.names('meal_log', 'food_key')).toEqual([`user:${bread}`]);
  expect(a.waiting()).toBe(0);
});

it('keeps the newest of two changes', async () => {
  const a = phone();
  const b = phone();
  a.food('Bread');
  await a.sync();
  await b.sync();
  a.db.run("UPDATE custom_food SET name = 'Older'");
  noteChanges(a.db, (clock += 1000), () => 'x'); // Offline.
  b.db.run("UPDATE custom_food SET name = 'Newer'");
  await b.sync();
  await a.sync();
  await b.sync();
  expect([a.names('custom_food'), b.names('custom_food')]).toEqual([['Newer'], ['Newer']]);
});

it('a set that comes for a workout deleted here goes too', async () => {
  const a = phone();
  a.workout('Legs');
  await a.sync();
  const { id } = cloud.live('workouts')[0]!;
  a.db.run('DELETE FROM workout_session');
  await cloud.save('sets', 'web-set', { workout_id: id, exercise: 'Dips', reps: 9, weight_kg: null }, clock);
  await a.sync();
  await a.sync();
  expect(cloud.live('sets')).toEqual([]);
});

it('a food that comes back keeps its number', async () => {
  const a = phone();
  const bread = a.food('Bread');
  a.meal('Bread', `user:${bread}`);
  await a.sync();
  const food = cloud.live('foods')[0]!;
  await cloud.save('foods', food.id, food, clock + 500, true);
  await a.sync();
  expect(a.names('custom_food')).toEqual([]);
  a.food('Another');
  await cloud.save('foods', food.id, food, clock + 5000);
  await a.sync();
  expect(a.db.all('SELECT id FROM custom_food WHERE name = ?', ['Bread'])).toEqual([{ id: bread }]);
});

it('a food deleted before the first sync has no number that means something else elsewhere', async () => {
  const a = phone();
  a.recipe('Old', 'user:7');
  await a.sync();
  expect(cloud.live('recipes')[0]).toMatchObject({ items: [{ foodKey: 'user:gone-7' }] });
  const b = phone();
  await b.sync();
  await b.sync();
  expect(b.names('recipe_item', 'food_key')).toEqual(['user:gone-7']);
});

describe('meeting an account that was used on the web', () => {
  const webDay = { title: 'Web', exercises: [{ name: 'Dips', sets: 3, reps: 8, weightKg: null }] };
  beforeEach(async () => {
    await cloud.save('plan_days', '1', webDay, clock);
    await cloud.save('plan_days', '4', webDay, clock);
    await cloud.save('targets', '2026-12-24', { kcal: 2000, protein_g: 1, carbs_g: 1, fat_g: 1 }, clock);
  });

  it.each([
    ['phone', ['Phone', 'Phone 5'], ['4', '5']],
    ['account', ['Web', 'Web'], ['1', '4']],
  ] as const)('keeps one whole weekly plan: %s', async (choice, titles, days) => {
    const a = phone(choice);
    a.planDay(4, 'Phone');
    a.planDay(5, 'Phone 5');
    await a.sync();
    expect(a.choosePlan).toHaveBeenCalledTimes(1);
    expect(a.names('plan_day', 'title')).toEqual(titles);
    expect(cloud.live('plan_days').map((d) => d.id).sort()).toEqual(days);
    await a.sync();
    expect(a.choosePlan).toHaveBeenCalledTimes(1);
    expect(a.names('plan_day', 'title')).toEqual(titles);
  });

  it('does not ask a phone without a plan', async () => {
    const a = phone();
    a.db.run("INSERT INTO daily_target (effective_from, kcal, protein_g, carbs_g, fat_g) VALUES ('2026-12-24', 1, 1, 1, 1), ('2026-12-01', 2, 1, 1, 1)");
    await a.sync();
    expect(a.choosePlan).not.toHaveBeenCalled();
    expect(a.names('plan_day', 'weekday')).toEqual([1, 4]);
    expect(a.db.all('SELECT kcal FROM daily_target ORDER BY kcal')).toEqual([{ kcal: 2 }, { kcal: 2000 }]);
  });
});

it('does not mix the food of two accounts', async () => {
  const a = phone();
  a.food('Bread');
  await a.sync();
  const first = cloud;
  cloud = fakeCloud();
  await cloud.save('foods', 'x', { name: 'Theirs' }, clock);
  expect(await a.sync({ account: 'ana' })).toBe('other-account');
  expect(a.names('custom_food')).toEqual(['Bread']);
  cloud = fakeCloud(); // An empty one may have it.
  expect(await a.sync({ account: 'ana' })).toBe('synced');
  expect(cloud.live('foods')).toHaveLength(1);
  expect(first.live('foods')).toHaveLength(1);
});

it('one row that is refused does not hold up the others', async () => {
  const a = phone();
  a.food('Refuse me');
  a.food('Bread');
  expect(await a.sync()).toBe('waiting');
  expect(cloud.live('foods').map((f) => f.name)).toEqual(['Bread']);
  expect(a.waiting()).toBe(1);
});

it('writes nothing after somebody signed out, and sends it later', async () => {
  const a = phone();
  a.food('Bread');
  const check = () => {
    throw new Error('signed out');
  };
  await expect(a.sync({ check })).rejects.toThrow('signed out');
  expect(a.db.all('SELECT * FROM sync_row')).toEqual([]);
  await a.sync();
  a.db.run("UPDATE custom_food SET name = 'Rye'");
  jest.spyOn(cloud, 'push').mockRejectedValueOnce(new Error('offline'));
  await expect(a.sync()).rejects.toThrow('offline');
  expect(a.waiting()).toBe(1);
  await a.sync();
  expect(cloud.live('foods')[0]!.name).toBe('Rye');
});
