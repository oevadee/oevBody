import { DEFAULT_THEME, isThemeId, type ColorMode, type ThemeId } from '@/constants/theme';

/** What the user picked in Settings. 'system' follows the iPhone's light/dark setting. */
export type Appearance = 'system' | 'light' | 'dark';
export type AppearanceSettings = { theme: ThemeId; appearance: Appearance };

/** Same defaults as oevFits: Ultraviolet, dark. */
export const DEFAULT_SETTINGS: AppearanceSettings = { theme: DEFAULT_THEME, appearance: 'dark' };

export const APPEARANCES: { value: Appearance; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export function isAppearance(value: unknown): value is Appearance {
  return value === 'system' || value === 'light' || value === 'dark';
}

/** Reads saved settings, falling back to defaults for anything missing or unknown. */
export function parseSettings(raw: string | null): AppearanceSettings {
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const value = JSON.parse(raw) as Partial<Record<keyof AppearanceSettings, unknown>>;
    return {
      theme: isThemeId(value.theme) ? value.theme : DEFAULT_SETTINGS.theme,
      appearance: isAppearance(value.appearance) ? value.appearance : DEFAULT_SETTINGS.appearance,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** The mode to draw in: the user's choice, or the system's when they chose System. */
export function resolveMode(appearance: Appearance, system: ColorMode | null | undefined): ColorMode {
  if (appearance !== 'system') return appearance;
  return system === 'light' ? 'light' : 'dark';
}
