import { act, render, screen } from '@testing-library/react-native';
import { Alert, AppState, Text } from 'react-native';

import { sync } from '../engine';
import { useSync, useSyncStatus } from '../run';

let mockAccount: { status: string; id?: string } = { status: 'in', id: 'adi' };
let mockChange: (event: { tableName: string }) => void;
jest.mock('expo-sqlite', () => ({ addDatabaseChangeListener: (listener: typeof mockChange) => ((mockChange = listener), { remove: jest.fn() }) }));
jest.mock('@/db/user/client', () => ({ userSqlite: {} }));
jest.mock('@/features/account/client', () => ({ accountClient: {}, getAccount: () => mockAccount, useAccount: () => mockAccount }));
jest.mock('../engine', () => ({ ...jest.requireActual('../engine'), sync: jest.fn() }));

const mockSync = sync as jest.MockedFunction<typeof sync>;
function App() {
  useSync();
  return <Text>{useSyncStatus()}</Text>;
}
const later = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

beforeEach(() => {
  jest.useFakeTimers();
  mockSync.mockReset().mockResolvedValue('synced');
  mockAccount = { status: 'in', id: 'adi' };
});
afterEach(() => jest.useRealTimers());

it('syncs at the start, sends changes together, and reads again when the app opens', async () => {
  const app = jest.spyOn(AppState, 'addEventListener');
  await render(<App />);
  expect(mockSync).toHaveBeenCalledTimes(1);
  expect(screen.getByText('synced')).toBeOnTheScreen();
  mockChange({ tableName: 'sync_row' });
  await later(2000);
  expect(mockSync).toHaveBeenCalledTimes(1);
  mockChange({ tableName: 'recipe' });
  mockChange({ tableName: 'recipe_item' });
  await later(2000);
  expect(mockSync).toHaveBeenCalledTimes(2);
  expect(mockSync.mock.lastCall![0].read).toBe(false);
  await act(async () => app.mock.calls.at(-1)![1]('active'));
  expect(mockSync.mock.lastCall![0].read).toBe(true);
});

it('says so when it did not work, and runs one round at a time', async () => {
  let fail!: (error: Error) => void;
  mockSync.mockImplementationOnce(() => new Promise((_, reject) => (fail = reject)));
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  await render(<App />);
  mockChange({ tableName: 'meal_log' });
  await later(2000);
  expect(mockSync).toHaveBeenCalledTimes(1);
  mockSync.mockRejectedValueOnce(new Error('offline'));
  await act(async () => fail(new Error('offline')));
  expect(mockSync).toHaveBeenCalledTimes(2);
  expect(screen.getByText('waiting')).toBeOnTheScreen();
});

it('stops when somebody else signed in, and asks about the plan', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await render(<App />);
  const { check, choosePlan } = mockSync.mock.lastCall![0];
  const chosen = choosePlan();
  alert.mock.lastCall![2]![1]!.onPress!();
  expect(await chosen).toBe('account');
  expect(check).not.toThrow();
  mockAccount = { status: 'in', id: 'ana' };
  expect(check).toThrow();
});

it('does nothing when nobody is signed in', async () => {
  mockAccount = { status: 'out' };
  await render(<App />);
  expect(mockSync).not.toHaveBeenCalled();
});
