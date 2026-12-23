import Storage from 'expo-sqlite/kv-store';
import { createThemeSync, type ThemeStorage } from 'oev-design-system/native';
import { useEffect } from 'react';

import { callDatabase, useAccount } from '@/features/account/client';

const KEY = 'appearance';
const PENDING_KEY = 'appearance-pending';

/** As saved. Only what somebody chose is in there: the account must not take a default for a choice. */
function readSaved(): { theme?: unknown; appearance?: unknown } {
  try {
    return JSON.parse(Storage.getItemSync(KEY) ?? 'null') ?? {};
  } catch {
    return {}; // Unreadable: nothing was chosen.
  }
}

/** Keeps the theme and Dark / Light / System on this phone, in the shape oevBody has always saved. */
export const appearanceStorage: ThemeStorage = {
  read: () => {
    const { theme, appearance } = readSaved();
    return { accentTheme: theme, preference: appearance };
  },
  write: ({ accentTheme, preference }) => {
    const saved = readSaved();
    Storage.setItemSync(KEY, JSON.stringify({ theme: accentTheme ?? saved.theme, appearance: preference ?? saved.appearance }));
  },
};

/** The theme of the account, the same in every oev app. Signed out, it stays on this phone. */
export const themeSync = createThemeSync({
  local: appearanceStorage,
  pending: { read: () => Storage.getItemSync(PENDING_KEY), write: (text) => Storage.setItemSync(PENDING_KEY, text) },
  call: callDatabase,
});

/** Follows who is signed in. Goes once in the root layout. */
export function useThemeSync(): void {
  const account = useAccount();
  // The email stands for the account: all that counts is whether it is another one.
  const user = account.status === 'in' ? account.email : null;
  useEffect(() => themeSync.setUser(user), [user]);
}
