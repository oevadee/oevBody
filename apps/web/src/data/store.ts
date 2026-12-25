import { stampOf, TABLES, type AnyRow, type Fields, type Row, type Table } from '@oevbody/core/sync/rows';

/** The network half, so that tests need none. */
export type Cloud = {
  /** At most `PAGE` rows with a higher rev, lowest first. */
  pull: (table: Table, after: number) => Promise<AnyRow[]>;
  push: (table: Table, rows: Omit<AnyRow, 'rev'>[]) => Promise<void>;
};
export const PAGE = 1000;

export type Change = { [T in Table]: { table: T; id: string; set: Partial<Fields[T]> } | { table: T; id: string; delete: true } }[Table];

export type State = {
  status: 'loading' | 'ready' | 'failed';
  /** What could not be saved, in words. */
  problem: string | null;
  tables: Record<Table, ReadonlyMap<string, AnyRow>>;
};

const NOT_SAVED = 'That was not saved. Check your connection and try again.';

export type Store = ReturnType<typeof createStore>;

/**
 * Everything of one person, in memory. A change shows at once and is then sent; when that fails it is taken back.
 * `refresh` brings what another device changed since.
 */
export function createStore(cloud: Cloud, now: () => number = Date.now) {
  let state: State = {
    status: 'loading',
    problem: null,
    tables: Object.fromEntries(TABLES.map((table) => [table, new Map()])) as unknown as State['tables'],
  };
  const revs = new Map<Table, number>();
  const listeners = new Set<() => void>();
  let sending: Promise<unknown> = Promise.resolve();
  let unsent = 0;
  let pulling: Promise<void> | null = null;

  const update = (change: Partial<State>) => {
    state = { ...state, ...change };
    listeners.forEach((listener) => listener());
  };
  const put = (tables: State['tables'], table: Table, rows: Iterable<AnyRow>): State['tables'] => {
    const next = new Map(tables[table]);
    for (const row of rows) next.set(row.id, row);
    return { ...tables, [table]: next };
  };

  async function pullTable(table: Table): Promise<AnyRow[]> {
    const found: AnyRow[] = [];
    let after = revs.get(table) ?? 0;
    for (;;) {
      const rows = await cloud.pull(table, after);
      found.push(...rows);
      after = rows.at(-1)?.rev ?? after;
      if (rows.length < PAGE) return found;
    }
  }

  async function pullAll(): Promise<void> {
    try {
      const pulled = await Promise.all(TABLES.map(async (table) => [table, await pullTable(table)] as const));
      let { tables } = state;
      for (const [table, rows] of pulled) {
        if (rows.length === 0) continue;
        revs.set(table, rows.at(-1)!.rev);
        // A change made here meanwhile is newer, and on its way.
        const newer = rows.filter((row) => {
          const mine = tables[table].get(row.id);
          return !mine || stampOf(row) >= stampOf(mine);
        });
        tables = put(tables, table, newer);
      }
      update({ status: 'ready', tables });
    } catch {
      // With data on the screen, an old copy is better than an error.
      if (state.status !== 'ready') update({ status: 'failed' });
    }
  }

  function refresh(): Promise<void> {
    if (state.status === 'failed') update({ status: 'loading' });
    pulling ??= pullAll().finally(() => {
      pulling = null;
    });
    return pulling;
  }

  /** Shows the changes and sends them, in order. True when they are saved. */
  function save(changes: Change[]): Promise<boolean> {
    const time = now();
    let { tables } = state;
    const made = changes.flatMap((change) => {
      const before = tables[change.table].get(change.id);
      if ('delete' in change && !before) return [];
      // Always newer than the version it replaces, also when the clock of the other device is ahead.
      const stamp = before ? Math.max(time, stampOf(before) + 1) : time;
      const row: AnyRow =
        'delete' in change
          ? { ...before!, deleted_at: stamp }
          : { rev: 0, created_at: time, ...before, ...change.set, id: change.id, updated_at: stamp, deleted_at: null };
      tables = put(tables, change.table, [row]);
      return [{ table: change.table, row, before }];
    });
    update({ tables, problem: null });

    const send = async (): Promise<boolean> => {
      try {
        for (const table of TABLES) {
          const rows = new Map(made.filter((m) => m.table === table).map(({ row: { rev: _, ...row } }) => [row.id, row]));
          if (rows.size) await cloud.push(table, [...rows.values()]);
        }
        return true;
      } catch {
        let kept = state.tables;
        for (const { table, row, before } of [...made].reverse()) {
          if (kept[table].get(row.id) !== row) continue; // Changed again since.
          const next = new Map(kept[table]);
          if (before) next.set(row.id, before);
          else next.delete(row.id);
          kept = { ...kept, [table]: next };
        }
        update({ tables: kept, problem: NOT_SAVED });
        return false;
      }
    };
    unsent += 1;
    const done = sending.then(send).finally(() => {
      unsent -= 1;
    });
    sending = done;
    return done;
  }

  return {
    get: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    refresh,
    save,
    isSending: () => unsent > 0,
    dismiss: () => update({ problem: null }),
  };
}

/** The rows that are not deleted. */
export const present = <T extends Table>(tables: State['tables'], table: T): Row<T>[] =>
  [...tables[table].values()].filter((row) => row.deleted_at === null) as unknown as Row<T>[];
