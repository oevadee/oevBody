/**
 * Adi's own data: custom foods, recipes, meal log, targets, training.
 * Lives in `user.db` on the phone and is migrated with Drizzle.
 *
 * The food catalogue is NOT here: it ships as a separate read-only `foods.db`
 * built by tools/food-import. Rows that point at a catalogue food store a
 * `foodKey` of the form "<source>:<sourceId>" (e.g. "off:5900000000000")
 * so they survive a catalogue rebuild.
 *
 * Nutrient values are per 100 g (or 100 ml when basis = 'ml').
 */
import { sql } from 'drizzle-orm';
import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

const createdAt = () =>
  integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`);

/** Foods Adi adds by hand. */
export const customFood = sqliteTable('custom_food', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  brand: text('brand'),
  basis: text('basis', { enum: ['g', 'ml'] }).notNull().default('g'),
  kcal: real('kcal').notNull(),
  proteinG: real('protein_g').notNull(),
  carbsG: real('carbs_g').notNull(),
  fatG: real('fat_g').notNull(),
  createdAt: createdAt(),
});

/** A saved recipe, e.g. "my oatmeal". */
export const recipe = sqliteTable('recipe', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  /** Weight of the finished dish; macros per 100 g are derived from it. */
  totalGrams: real('total_grams').notNull(),
  servings: real('servings').notNull().default(1),
  createdAt: createdAt(),
});

export const recipeItem = sqliteTable(
  'recipe_item',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    recipeId: integer('recipe_id')
      .notNull()
      .references(() => recipe.id, { onDelete: 'cascade' }),
    /** Catalogue food ("off:…") or custom food ("user:<id>"). */
    foodKey: text('food_key').notNull(),
    grams: real('grams').notNull(),
  },
  (t) => [index('recipe_item_recipe_idx').on(t.recipeId)],
);

export const mealLog = sqliteTable(
  'meal_log',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    /** Local calendar day, YYYY-MM-DD. */
    date: text('date').notNull(),
    meal: text('meal', { enum: ['breakfast', 'lunch', 'dinner', 'snack'] }).notNull(),
    foodKey: text('food_key'),
    recipeId: integer('recipe_id').references(() => recipe.id, { onDelete: 'set null' }),
    /** Display name at the time of logging. */
    name: text('name').notNull(),
    /** Amount eaten, in `unit` (grams, or ml for liquids). */
    grams: real('grams').notNull(),
    unit: text('unit', { enum: ['g', 'ml'] }).notNull().default('g'),
    // Snapshot so history doesn't change when the catalogue is rebuilt.
    kcal: real('kcal').notNull(),
    proteinG: real('protein_g').notNull(),
    carbsG: real('carbs_g').notNull(),
    fatG: real('fat_g').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('meal_log_date_idx').on(t.date)],
);

export const dailyTarget = sqliteTable('daily_target', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  /** Target applies from this day (YYYY-MM-DD) until the next row. */
  effectiveFrom: text('effective_from').notNull().unique(),
  kcal: real('kcal').notNull(),
  proteinG: real('protein_g').notNull(),
  carbsG: real('carbs_g').notNull(),
  fatG: real('fat_g').notNull(),
});

export const bodyMetric = sqliteTable('body_metric', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  date: text('date').notNull(),
  weightKg: real('weight_kg').notNull(),
  source: text('source', { enum: ['manual', 'healthkit'] }).notNull().default('manual'),
});

/** An AI-generated training program; the full plan is stored as JSON. */
export const program = sqliteTable('program', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  goal: text('goal').notNull(),
  startDate: text('start_date').notNull(),
  weeks: integer('weeks').notNull(),
  daysPerWeek: integer('days_per_week').notNull(),
  planJson: text('plan_json', { mode: 'json' }).notNull(),
  version: integer('version').notNull().default(1),
  createdAt: createdAt(),
});

/** Adi's own weekly plan: one row per weekday that has a workout. */
export const planDay = sqliteTable('plan_day', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  /** 1 = Monday … 7 = Sunday. */
  weekday: integer('weekday').notNull().unique(),
  /** e.g. "Push" or "Legs". */
  title: text('title').notNull(),
});

export const planExercise = sqliteTable(
  'plan_exercise',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    planDayId: integer('plan_day_id')
      .notNull()
      .references(() => planDay.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    name: text('name').notNull(),
    sets: integer('sets').notNull(),
    reps: integer('reps').notNull(),
    /** Target weight; null for bodyweight. */
    weightKg: real('weight_kg'),
  },
  (t) => [index('plan_exercise_day_idx').on(t.planDayId)],
);

export const workoutSession = sqliteTable('workout_session', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  /** Local calendar day, YYYY-MM-DD. */
  date: text('date').notNull().default(''),
  title: text('title').notNull().default('Workout'),
  programId: integer('program_id').references(() => program.id, { onDelete: 'set null' }),
  /** Which planned session this was: "day:<weekday>" for the weekly plan. */
  plannedSessionRef: text('planned_session_ref'),
  startedAt: integer('started_at', { mode: 'timestamp' }).notNull(),
  finishedAt: integer('finished_at', { mode: 'timestamp' }),
  notes: text('notes'),
});

export const setLog = sqliteTable(
  'set_log',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => workoutSession.id, { onDelete: 'cascade' }),
    /** Exercise name as written in the plan (a free-exercise-db id may come later). */
    exerciseId: text('exercise_id').notNull(),
    setIndex: integer('set_index').notNull(),
    type: text('type', { enum: ['warmup', 'working'] }).notNull().default('working'),
    reps: integer('reps'),
    weightKg: real('weight_kg'),
    rpe: real('rpe'),
    /** Filled by the camera form check in a later phase. */
    formFlags: text('form_flags', { mode: 'json' }),
  },
  (t) => [index('set_log_session_idx').on(t.sessionId)],
);

/**
 * What sync knows about each row of the account: its id there, how it looked when it was last compared, and when it
 * changed. A row stays after its food or workout is deleted, so that the deletion reaches the other devices.
 */
export const syncRow = sqliteTable(
  'sync_row',
  {
    /** The table in oevDB, such as "meals". */
    kind: text('kind').notNull(),
    id: text('id').notNull(),
    /** The id in this database. Null for what is known by its day or weekday. */
    localId: integer('local_id'),
    /** The columns in oevDB, as JSON. */
    fields: text('fields').notNull(),
    /** Milliseconds, as in oevDB. */
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
    deletedAt: integer('deleted_at'),
    /** Not in the account yet. */
    isWaiting: integer('is_waiting', { mode: 'boolean' }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.kind, t.id] }), index('sync_row_local_idx').on(t.kind, t.localId)],
);

/** Whose account this phone syncs with, and how far each table was read. */
export const syncState = sqliteTable('sync_state', { key: text('key').primaryKey(), value: text('value').notNull() });
