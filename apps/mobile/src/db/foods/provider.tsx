import { SQLiteProvider } from 'expo-sqlite';
import type { ReactNode } from 'react';

import { FOODS_DB_VERSION } from './version';

/**
 * Opens the bundled, read-only food catalogue. The file name includes the build version,
 * so shipping a rebuilt foods.db makes the app copy the new file instead of reusing the old one.
 */
export function FoodsDbProvider({ children }: { children: ReactNode }) {
  return (
    <SQLiteProvider
      databaseName={`foods-${FOODS_DB_VERSION}.db`}
      assetSource={{ assetId: require('@/assets/db/foods.db') }}>
      {children}
    </SQLiteProvider>
  );
}
