/**
 * Keeps this phone and the account the same. The screens know nothing of it: they read and write user.db, and this
 * compares it with how it looked before (`sync_row`) to find what changed. For each row the newest version wins.
 */
import { stampOf, TABLES, type AnyRow, type Fields, type Table } from '@oevbody/core/sync/rows';

import { LOCAL, type LocalRow, type Sql } from './local';

/** The network half, so that tests need none. */
export type Cloud = {
  /** At most `PAGE` rows with a higher rev, lowest first. */
  pull: (table: Table, after: number) => Promise<AnyRow[]>;
  /** Throws `Refused` when the database does not take a row. */
  push: (table: Table, rows: Omit<AnyRow, 'rev'>[]) => Promise<void>;
};
export class Refused extends Error {}
export const PAGE = 1000;
const BATCH = 200;

export type Plan = 'phone' | 'account';
/** `waiting`: the account did not take everything. */
export type Outcome = 'synced' | 'waiting' | 'other-account';
type Pulled = Map<Table, AnyRow[]>;
type Known = { id: string; localId: number | null; fields: string; createdAt: number; updatedAt: number; deletedAt: number | null; isWaiting: number };

/** What names something is read before it, so that what is named is always there. */
const STAGES: Table[][] = [['meals', 'sets', 'targets', 'plan_days', 'coach_profiles'], ['recipes', 'workouts'], ['foods']];

const KNOWN = 'id, local_id AS localId, fields, created_at AS createdAt, updated_at AS updatedAt, deleted_at AS deletedAt, is_waiting AS isWaiting';
const knownStamp = (row: Known) => Math.max(row.updatedAt, row.deletedAt ?? 0);
const readKnown = (db: Sql, table: Table) => db.all<Known>(`SELECT ${KNOWN} FROM sync_row WHERE kind = ?`, [table]);

function remember(db: Sql, table: Table, row: Known): void {
  db.run(
    'INSERT OR REPLACE INTO sync_row (kind, id, local_id, fields, created_at, updated_at, deleted_at, is_waiting) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [table, row.id, row.localId, row.fields, row.createdAt, row.updatedAt, row.deletedAt, row.isWaiting],
  );
}

const getState = (db: Sql, key: string) => db.all<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [key])[0]?.value ?? null;
const setState = (db: Sql, key: string, value: string) => db.run('INSERT OR REPLACE INTO sync_state (key, value) VALUES (?, ?)', [key, value]);

/** The account that this phone syncs with, also after signing out. */
export const linkedAccount = (db: Sql) => getState(db, 'account');

/** Unties the phone from its account. The food and training stay on the phone. */
export function forget(db: Sql): void {
  db.transaction(() => {
    db.run('DELETE FROM sync_row');
    db.run('DELETE FROM sync_state');
  });
}

/** Notes what changed on this phone since the last time. `stamp` says how old a row is that was never compared. */
export function noteChanges(db: Sql, now: number, newId: () => string, stamp: (table: Table, row: LocalRow) => number = () => now): void {
  for (const table of TABLES) {
    const known = readKnown(db, table);
    const byId = new Map(known.map((row) => [row.id, row]));
    const byLocalId = new Map(known.filter((row) => row.localId !== null).map((row) => [row.localId, row]));
    const seen = new Set<string>();
    for (const row of LOCAL[table].read(db) as LocalRow[]) {
      const before = row.id === undefined ? byLocalId.get(row.localId!) : byId.get(row.id);
      const id = before?.id ?? row.id ?? newId();
      const fields = JSON.stringify(row.fields);
      seen.add(id);
      if (before && before.deletedAt === null && before.fields === fields) continue;
      // Always newer than the version it replaces, also when the clock of the other device is ahead.
      const updatedAt = before ? Math.max(now, knownStamp(before) + 1) : stamp(table, row);
      remember(db, table, { id, localId: row.localId ?? null, fields, createdAt: before?.createdAt ?? row.createdAt, updatedAt, deletedAt: null, isWaiting: 1 });
    }
    for (const row of known) {
      if (row.deletedAt === null && !seen.has(row.id)) remember(db, table, { ...row, deletedAt: Math.max(now, knownStamp(row) + 1), isWaiting: 1 });
    }
  }
}

async function pull(db: Sql, cloud: Cloud, fromStart = false): Promise<Pulled> {
  const pulled: Pulled = new Map();
  for (const stage of STAGES) {
    await Promise.all(
      stage.map(async (table) => {
        const rows: AnyRow[] = [];
        let after = fromStart ? 0 : Number(getState(db, `rev:${table}`) ?? 0);
        for (;;) {
          const page = await cloud.pull(table, after);
          rows.push(...page);
          after = page.at(-1)?.rev ?? after;
          if (page.length < PAGE) break;
        }
        pulled.set(table, rows);
      }),
    );
  }
  return pulled;
}

/** The row without what the database adds to every row. */
function fieldsOf({ user_id: _user, id: _id, rev: _rev, created_at: _created, updated_at: _updated, deleted_at: _deleted, ...fields }: AnyRow & { user_id?: string }): string {
  return JSON.stringify(fields);
}

/** Writes what is newer in the account to this phone. */
function apply(db: Sql, pulled: Pulled): void {
  for (const table of TABLES) {
    const rows = pulled.get(table) ?? [];
    if (rows.length === 0) continue;
    const known = new Map(readKnown(db, table).map((row) => [row.id, row]));
    const written = new Set<string>();
    // Oldest first, as the sets of a workout are numbered in the order in which they come.
    for (const row of [...rows].sort((a, b) => a.created_at - b.created_at)) {
      const before = known.get(row.id);
      if (before && stampOf(row) <= knownStamp(before)) {
        // Our own change coming back, or an older one than ours.
        if (before.isWaiting && stampOf(row) === knownStamp(before)) remember(db, table, { ...before, isWaiting: 0 });
        continue;
      }
      let localId = before?.localId ?? null;
      if (row.deleted_at !== null) LOCAL[table].remove(db, row.id, localId);
      else {
        localId = LOCAL[table].write(db, row.id, row as unknown as Fields[Table] as never, localId, row.created_at);
        written.add(row.id);
      }
      remember(db, table, {
        id: row.id, localId, fields: before?.fields ?? fieldsOf(row), createdAt: row.created_at, updatedAt: row.updated_at, deletedAt: row.deleted_at, isWaiting: 0,
      });
    }
    // Compared later with how this phone reads it, which can differ from how the account writes it.
    if (written.size) {
      const ids = new Map(readKnown(db, table).map((row) => [row.localId, row.id]));
      for (const row of LOCAL[table].read(db) as LocalRow[]) {
        const id = row.id ?? ids.get(row.localId!);
        if (id && written.has(id)) db.run('UPDATE sync_row SET fields = ? WHERE kind = ? AND id = ?', [JSON.stringify(row.fields), table, id]);
      }
    }
    setState(db, `rev:${table}`, String(rows.at(-1)!.rev));
  }
}

/** Sends what is waiting. */
async function push(db: Sql, cloud: Cloud, check: () => void): Promise<void> {
  for (const table of TABLES) {
    const waiting = readKnown(db, table).filter((row) => row.isWaiting);
    const send = async (rows: Known[]) => {
      await cloud.push(
        table,
        rows.map((row) => ({ ...JSON.parse(row.fields), id: row.id, created_at: row.createdAt, updated_at: row.updatedAt, deleted_at: row.deletedAt })),
      );
      check();
      db.transaction(() => {
        // Not when it changed again meanwhile.
        for (const row of rows) {
          db.run('UPDATE sync_row SET is_waiting = 0 WHERE kind = ? AND id = ? AND updated_at = ? AND deleted_at IS ?', [table, row.id, row.updatedAt, row.deletedAt]);
        }
      });
    };
    for (let start = 0; start < waiting.length; start += BATCH) {
      const rows = waiting.slice(start, start + BATCH);
      try {
        await send(rows);
      } catch (error) {
        if (!(error instanceof Refused)) throw error;
        // One bad row must not hold up the others. It is tried again next time.
        for (const row of rows) {
          await send([row]).catch((reason) => {
            if (!(reason instanceof Refused)) throw reason;
          });
        }
      }
    }
  }
}

type LivePlan = Map<string, string>;
const planOfPhone = (db: Sql): LivePlan => new Map(LOCAL.plan_days.read(db).map((day) => [day.id!, JSON.stringify([day.fields.title, day.fields.exercises.map((e) => [e.name, e.sets, e.reps, e.weightKg])])]));
const planOfAccount = (pulled: Pulled): LivePlan =>
  new Map(
    (pulled.get('plan_days') ?? [])
      .filter((row) => row.deleted_at === null)
      .map((row) => {
        const { title, exercises } = row as unknown as Fields['plan_days'];
        return [row.id, JSON.stringify([title, exercises.map((e) => [e.name, e.sets, e.reps, e.weightKg])])];
      }),
  );
const samePlan = (a: LivePlan, b: LivePlan) => a.size === b.size && [...a].every(([day, plan]) => b.get(day) === plan);

export type SyncOptions = {
  db: Sql;
  cloud: Cloud;
  account: string;
  /** Both have a weekly plan, and a mix of two would be neither. Asked once, when the phone meets the account. */
  choosePlan: () => Promise<Plan>;
  newId: () => string;
  now?: () => number;
  /** False to only send. */
  read?: boolean;
  /** Throws when somebody else signed in, or nobody. Called before anything is written. */
  check?: () => void;
};

/** One round: notes what changed here, reads what changed there, and sends the rest. Throws without a connection. */
export async function sync({ db, cloud, account, choosePlan, newId, now = Date.now, read = true, check = () => {} }: SyncOptions): Promise<Outcome> {
  const linked = linkedAccount(db);
  if (linked === account) {
    db.transaction(() => noteChanges(db, now(), newId));
    if (read) {
      const pulled = await pull(db, cloud);
      check();
      db.transaction(() => {
        noteChanges(db, now(), newId);
        apply(db, pulled);
      });
    }
  } else {
    const pulled = await pull(db, cloud, true);
    // The food of two people could never be taken apart again.
    if (linked !== null && [...pulled.values()].some((rows) => rows.some((row) => row.deleted_at === null))) return 'other-account';
    const [mine, theirs] = [planOfPhone(db), planOfAccount(pulled)];
    const plan = mine.size && theirs.size && !samePlan(mine, theirs) ? await choosePlan() : null;
    check();
    db.transaction(() => {
      db.run('DELETE FROM sync_row');
      db.run('DELETE FROM sync_state');
      if (plan === 'account') db.run('DELETE FROM plan_day WHERE true');
      const kept = planOfPhone(db);
      const newest = Math.max(now(), ...(pulled.get('plan_days') ?? []).map((row) => stampOf(row) + 1));
      // As old as they are, so that what was changed on the web since then wins.
      noteChanges(db, now(), newId, (table, row) => (plan === 'phone' && table === 'plan_days' ? newest : row.createdAt));
      apply(db, pulled);
      // The days that only the other plan has.
      if (plan === 'phone') for (const day of LOCAL.plan_days.read(db)) if (!kept.has(day.id!)) LOCAL.plan_days.remove(db, day.id!, null);
      setState(db, 'account', account);
      noteChanges(db, now(), newId);
    });
  }
  await push(db, cloud, check);
  return db.all('SELECT id FROM sync_row WHERE is_waiting = 1 LIMIT 1').length ? 'waiting' : 'synced';
}
