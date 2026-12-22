import Storage from 'expo-sqlite/kv-store';
import type { ThemeStorage } from 'oev-design-system/native';

import { parseSettings } from '@/features/appearance/settings';

const KEY = 'appearance';

/** Keeps the theme and Light / Dark / System on this phone, in the shape oevBody has always saved. */
export const appearanceStorage: ThemeStorage = {
  read: () => {
    const { theme, appearance } = parseSettings(Storage.getItemSync(KEY));
    return { accentTheme: theme, preference: appearance };
  },
  write: ({ accentTheme, preference }) => {
    const saved = parseSettings(Storage.getItemSync(KEY));
    Storage.setItemSync(KEY, JSON.stringify({ theme: accentTheme ?? saved.theme, appearance: preference ?? saved.appearance }));
  },
};
