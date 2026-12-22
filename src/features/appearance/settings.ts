import { parseThemeChoice, type AccentTheme, type ThemePreference } from 'oev-design-system/tokens';

/** What the user picked in Settings, as it is saved. 'system' follows the iPhone's light/dark setting. */
export type AppearanceSettings = { theme: AccentTheme; appearance: ThemePreference };

export const APPEARANCES: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** Reads saved settings, falling back to the design system's defaults for anything missing or unknown. */
export function parseSettings(raw: string | null): AppearanceSettings {
  let saved: { theme?: unknown; appearance?: unknown } | null = null;
  try {
    saved = JSON.parse(raw ?? 'null');
  } catch {
    // Unreadable: the defaults.
  }
  const { accentTheme, preference } = parseThemeChoice({ accentTheme: saved?.theme, preference: saved?.appearance });
  return { theme: accentTheme, appearance: preference };
}
