import { stampOf, TABLES, type AnyRow, type Table } from '@oevbody/core/sync/rows';
import { beforeEach, expect, test, vi } from 'vitest';

import { createStore, PAGE, present, type Cloud } from './store';

/** Behaves as oevDB does: the newest version of a row wins, and each accepted one gets the next rev. */
function fakeCloud() {
  const tables = Object.fromEntries(TABLES.map((t) => [t, new Map<string, AnyRow>()])) as Record<Table, Map<string, AnyRow>>;
  let rev = 0;
  const push: Cloud['push'] = async (table, rows) => {
    for (const row of rows as AnyRow[]) {
      const old = tables[table].get(row.id);
      if (!old || stampOf(row) > stampOf(old)) tables[table].set(row.id, { ...row, rev: ++rev });
    }
  };
  const pull: Cloud['pull'] = async (table, after) =>
    [...tables[table].values()].filter((r) => r.rev > after).sort((a, b) => a.rev - b.rev).slice(0, PAGE);
  return { tables, push: vi.fn(push), pull: vi.fn(pull) };
}
const legs = { title: 'Legs', exercises: [] };

let cloud: ReturnType<typeof fakeCloud>;
let clock: number;
const device = () => createStore(cloud, () => clock);
beforeEach(() => {
  cloud = fakeCloud();
  clock = 1000;
});

test('what one device saves, another one gets', async () => {
  const web = device();
  const phone = device();
  await Promise.all([web.refresh(), phone.refresh()]);
  expect(await web.save([{ table: 'plan_days', id: '4', set: legs }])).toBe(true);
  await phone.refresh();
  expect(present(phone.get().tables, 'plan_days')).toMatchObject([{ id: '4', title: 'Legs' }]);
  await phone.save([{ table: 'plan_days', id: '4', delete: true }]);
  await web.refresh();
  expect(present(web.get().tables, 'plan_days')).toEqual([]);
});

test('a day can come back after it was deleted, within the same millisecond', async () => {
  const web = device();
  await web.save([{ table: 'plan_days', id: '4', set: legs }]);
  await web.save([{ table: 'plan_days', id: '4', delete: true }]);
  await web.save([{ table: 'plan_days', id: '4', set: { ...legs, title: 'Push' } }]);
  expect(cloud.tables.plan_days.get('4')).toMatchObject({ title: 'Push', deleted_at: null });
});

test('a change wins over an older one from a device whose clock is ahead', async () => {
  const web = device();
  clock = 9_000_000;
  const phone = device();
  await phone.save([{ table: 'plan_days', id: '4', set: legs }]);
  clock = 1000;
  await web.refresh();
  await web.save([{ table: 'plan_days', id: '4', set: { title: 'Push' } }]);
  expect(cloud.tables.plan_days.get('4')).toMatchObject({ title: 'Push' });
});

test('shows a change at once, and takes it back when it cannot be saved', async () => {
  const web = device();
  await web.save([{ table: 'plan_days', id: '4', set: legs }]);
  cloud.push.mockRejectedValueOnce(new Error('offline'));
  const saving = web.save([
    { table: 'plan_days', id: '4', set: { title: 'Push' } },
    { table: 'plan_days', id: '5', set: legs },
  ]);
  expect(present(web.get().tables, 'plan_days').map((d) => d.title)).toEqual(['Push', 'Legs']);
  expect(await saving).toBe(false);
  expect(present(web.get().tables, 'plan_days').map((d) => d.title)).toEqual(['Legs']);
  expect(web.get().problem).toMatch(/not saved/);
  expect(await web.save([{ table: 'plan_days', id: '4', set: { title: 'Pull' } }])).toBe(true);
  expect(web.get().problem).toBeNull();
});

test('keeps a later change when an earlier one fails', async () => {
  const web = device();
  cloud.push.mockRejectedValueOnce(new Error('offline'));
  const first = web.save([{ table: 'plan_days', id: '4', set: legs }]);
  const second = web.save([{ table: 'plan_days', id: '4', set: { title: 'Push' } }]);
  expect(await first).toBe(false);
  expect(await second).toBe(true);
  expect(present(web.get().tables, 'plan_days')).toMatchObject([{ title: 'Push' }]);
  expect(cloud.tables.plan_days.get('4')).toMatchObject({ title: 'Push', exercises: [] });
});

test('a refresh does not undo a change that is still on its way', async () => {
  const web = device();
  await web.save([{ table: 'plan_days', id: '4', set: legs }]);
  let release = () => {};
  cloud.push.mockImplementationOnce(() => new Promise((done) => (release = done)));
  clock = 2000;
  const saving = web.save([{ table: 'plan_days', id: '4', set: { title: 'Push' } }]);
  await web.refresh();
  expect(present(web.get().tables, 'plan_days')).toMatchObject([{ title: 'Push' }]);
  release();
  await saving;
});

test('reads page after page', async () => {
  const many = Array.from({ length: PAGE + 5 }, (_, i) => ({ id: `s${i}`, created_at: 1, updated_at: 1, deleted_at: null }));
  await cloud.push('sets', many);
  const web = device();
  await web.refresh();
  expect(present(web.get().tables, 'sets')).toHaveLength(PAGE + 5);
  cloud.pull.mockClear();
  await web.refresh();
  expect(cloud.pull).toHaveBeenCalledWith('sets', PAGE + 5);
});

test('says when the first load failed, and tries again', async () => {
  cloud.pull.mockRejectedValueOnce(new Error('offline'));
  const web = device();
  await web.refresh();
  expect(web.get().status).toBe('failed');
  await web.refresh();
  expect(web.get().status).toBe('ready');
  cloud.pull.mockRejectedValueOnce(new Error('offline'));
  await web.refresh();
  expect(web.get().status).toBe('ready');
});
