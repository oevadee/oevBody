import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import * as schema from './schema';

/** Adi's own data. Change listener on so `useLiveQuery` re-renders on writes. */
export const userSqlite = openDatabaseSync('user.db', { enableChangeListener: true });
userSqlite.execSync('PRAGMA foreign_keys = ON;');

export const userDb = drizzle(userSqlite, { schema });
