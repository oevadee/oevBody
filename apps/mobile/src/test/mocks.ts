/**
 * Helpers for screen tests: a fake Drizzle query builder that remembers which table and
 * columns a query reads, so a mocked useLiveQuery can answer each query with test rows.
 */
import { getTableName } from 'drizzle-orm';

export interface FakeQuery {
  table?: string;
  fields: string[];
}

export function fakeDb() {
  const make = (): unknown => {
    const q: FakeQuery & Record<string, unknown> = { fields: [] };
    const proxy: unknown = new Proxy(q, {
      get(target, prop) {
        if (prop in target) return target[prop as string];
        return (...args: unknown[]) => {
          if (prop === 'select' && args[0] && typeof args[0] === 'object') target.fields = Object.keys(args[0] as object);
          if (prop === 'from') target.table = getTableName(args[0] as never);
          return proxy;
        };
      },
    });
    return proxy;
  };
  return new Proxy(
    {},
    {
      get:
        (_t, prop) =>
        (...args: unknown[]) =>
          (make() as Record<string | symbol, (...a: unknown[]) => unknown>)[prop](...args),
    },
  ) as never;
}
