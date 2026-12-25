import { addDatabaseChangeListener } from 'expo-sqlite';
import { useEffect, useSyncExternalStore } from 'react';
import { Alert, AppState } from 'react-native';

import { userSqlite } from '@/db/user/client';
import { accountClient, getAccount, useAccount } from '@/features/account/client';

import { cloudOf } from './cloud';
import { forget, sync, type Outcome, type Plan } from './engine';
import { LOCAL_TABLES, type Sql } from './local';

/** After the last change, so that a whole recipe goes at once. */
const WAIT = 1000;

const db: Sql = {
  all: (query, params = []) => userSqlite.getAllSync(query, params),
  run: (query, params = []) => void userSqlite.runSync(query, params),
  transaction: (work) => userSqlite.withTransactionSync(work),
};
const newId = () => userSqlite.getFirstSync<{ id: string }>('SELECT lower(hex(randomblob(16))) AS id')!.id;

export type SyncStatus = 'syncing' | Outcome;
let status: SyncStatus = 'syncing';
const listeners = new Set<() => void>();
function setStatus(next: SyncStatus): void {
  status = next;
  listeners.forEach((listener) => listener());
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => status,
  );
}

/** What the profile button says when somebody has to do something, or null. */
export function useSyncAttention(): string | null {
  const isIn = useAccount().status === 'in';
  return useSyncStatus() === 'other-account' && isIn ? 'food and training are not syncing' : null;
}

const choosePlan = () =>
  new Promise<Plan>((resolve) =>
    Alert.alert(
      'Which weekly plan do you want to keep?',
      'The plan on this phone and the plan in your account are different. The other one is deleted. Your workouts stay.',
      [
        { text: 'This phone’s plan', onPress: () => resolve('phone') },
        { text: 'My account’s plan', onPress: () => resolve('account') },
      ],
      { cancelable: false },
    ),
  );

let running = false;
/** What was asked for while a round was running. */
let next: 'send' | 'all' | null = null;

/** Never two rounds at once. */
async function run(what: 'send' | 'all'): Promise<void> {
  if (running) {
    next = next === 'all' ? 'all' : what;
    return;
  }
  const account = getAccount();
  if (account.status !== 'in') return;
  running = true;
  if (what === 'all') setStatus('syncing');
  const check = () => {
    const now = getAccount();
    if (now.status !== 'in' || now.id !== account.id) throw new Error('Somebody else signed in');
  };
  try {
    // After a failure the changes of the account may be missing here too.
    const read = what === 'all' || status !== 'synced';
    setStatus(await sync({ db, cloud: cloudOf(accountClient, check), account: account.id, choosePlan, newId, read, check }));
  } catch (error) {
    // Mostly no connection. Everything is still on the phone, and goes with the next round.
    if (__DEV__) console.warn('Sync did not work', error);
    setStatus('waiting');
  }
  running = false;
  const then = next;
  next = null;
  if (then) await run(then);
}

/** Keeps food and training the same as in the account. Goes once in the app, after the migrations. */
export function useSync(): void {
  const account = useAccount();
  const id = account.status === 'in' ? account.id : null;
  useEffect(() => {
    if (!id) return;
    void run('all');
    let timer: ReturnType<typeof setTimeout> | undefined;
    const changes = addDatabaseChangeListener(({ tableName }) => {
      if (!LOCAL_TABLES.has(tableName)) return;
      clearTimeout(timer);
      timer = setTimeout(() => void run('send'), WAIT);
    });
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') void run('all');
    });
    return () => {
      clearTimeout(timer);
      changes.remove();
      app.remove();
    };
  }, [id]);
}

/** After the account was deleted. What is on the phone stays, and goes to the next account that signs in. */
export const forgetAccount = () => forget(db);
