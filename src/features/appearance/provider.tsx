import Storage from 'expo-sqlite/kv-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance as RNAppearance, useColorScheme } from 'react-native';

import { paletteFor, type ColorMode, type Palette } from '@/constants/theme';
import { parseSettings, resolveMode, type AppearanceSettings } from '@/features/appearance/settings';

const KEY = 'appearance';

type Value = AppearanceSettings & {
  mode: ColorMode;
  palette: Palette;
  update: (patch: Partial<AppearanceSettings>) => void;
};

const AppearanceContext = createContext<Value | null>(null);

/** Push the user's Light/Dark choice to iOS so native parts (tab bar, alerts, keyboard) match. */
function applyToSystem(settings: AppearanceSettings) {
  RNAppearance.setColorScheme(settings.appearance === 'system' ? 'unspecified' : settings.appearance);
}

/** Holds the chosen theme and Light / Dark / System setting, saved on the device. */
export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppearanceSettings>(() => {
    const saved = parseSettings(Storage.getItemSync(KEY));
    applyToSystem(saved);
    return saved;
  });
  const system = useColorScheme();
  const mode = resolveMode(settings.appearance, system);

  useEffect(() => applyToSystem(settings), [settings]);

  const update = useCallback((patch: Partial<AppearanceSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      Storage.setItemSync(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ ...settings, mode, palette: paletteFor(settings.theme, mode), update }),
    [settings, mode, update],
  );
  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance() {
  const value = useContext(AppearanceContext);
  if (!value) throw new Error('useAppearance must be used inside AppearanceProvider');
  return value;
}
