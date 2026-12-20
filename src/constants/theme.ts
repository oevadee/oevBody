import { Platform } from 'react-native';

/**
 * Color themes shared with oevFits: seven hues, each with a dark and a light palette.
 * Screens use colors by role (theme.accent, theme.textMuted…), never by hex.
 *
 * - accent: fills only (primary buttons, selected chips, progress bars). Put onAccent on top.
 * - accentText: accent as text, icons or outlines (links, active tab, spinners).
 *   On light mode some accents (lime, aqua, tangerine, yellow) are too pale to read as text.
 * - danger: errors, destructive actions and going over a target.
 */
export const Themes = {
  ultraviolet: {
    name: 'Ultraviolet',
    dark: {
      background: '#0E0A1A',
      surface: '#1A1430',
      text: '#F4F1FF',
      textMuted: '#A79FC4',
      line: '#2C2448',
      accent: '#9B6DFF',
      onAccent: '#0B0B0C',
      accentText: '#A886FF',
      danger: '#FF8A80',
    },
    light: {
      background: '#F7F4FF',
      surface: '#FFFFFF',
      text: '#1A1033',
      textMuted: '#5F5680',
      line: '#E2DAF7',
      accent: '#7C3AED',
      onAccent: '#FFFFFF',
      accentText: '#6D28D9',
      danger: '#B3261E',
    },
  },
  hotPink: {
    name: 'Hot Pink',
    dark: {
      background: '#160B0F',
      surface: '#24141A',
      text: '#FFF0F4',
      textMuted: '#C49AA6',
      line: '#3A2229',
      accent: '#FF5C9A',
      onAccent: '#160B0F',
      accentText: '#FF6FA8',
      danger: '#FF8A80',
    },
    light: {
      background: '#FFF3F7',
      surface: '#FFFFFF',
      text: '#2A0E18',
      textMuted: '#7D5361',
      line: '#F6D7E2',
      accent: '#DB2777',
      onAccent: '#FFFFFF',
      accentText: '#BE185D',
      danger: '#B3261E',
    },
  },
  electricLime: {
    name: 'Electric Lime',
    dark: {
      background: '#0C100A',
      surface: '#171D13',
      text: '#F2F7EC',
      textMuted: '#9FAA94',
      line: '#283022',
      accent: '#C6FF3D',
      onAccent: '#0C100A',
      accentText: '#C6FF3D',
      danger: '#FF8A80',
    },
    light: {
      background: '#F6FAEE',
      surface: '#FFFFFF',
      text: '#141A0A',
      textMuted: '#56614A',
      line: '#DCE7C8',
      accent: '#B5F23A',
      onAccent: '#141A0A',
      accentText: '#3F6B0E',
      danger: '#B3261E',
    },
  },
  cyberAqua: {
    name: 'Cyber Aqua',
    dark: {
      background: '#061418',
      surface: '#0E2229',
      text: '#E8FBFF',
      textMuted: '#8FB3BC',
      line: '#1A3640',
      accent: '#2EE6D6',
      onAccent: '#061418',
      accentText: '#2EE6D6',
      danger: '#FF8A80',
    },
    light: {
      background: '#EFFAF9',
      surface: '#FFFFFF',
      text: '#06201E',
      textMuted: '#46635F',
      line: '#CBE7E3',
      accent: '#22D3C5',
      onAccent: '#06201E',
      accentText: '#0F766E',
      danger: '#B3261E',
    },
  },
  tangerine: {
    name: 'Tangerine',
    dark: {
      background: '#140D06',
      surface: '#22170D',
      text: '#FFF4E8',
      textMuted: '#C3A78A',
      line: '#3A2A1A',
      accent: '#FF8A1F',
      onAccent: '#140D06',
      accentText: '#FF9A3D',
      danger: '#FF8A80',
    },
    light: {
      background: '#FFF6EE',
      surface: '#FFFFFF',
      text: '#24150A',
      textMuted: '#75594A',
      line: '#F3DCC8',
      accent: '#FF7A1A',
      onAccent: '#1F1206',
      accentText: '#C2410C',
      danger: '#B3261E',
    },
  },
  cobalt: {
    name: 'Cobalt',
    dark: {
      background: '#070B1A',
      surface: '#111832',
      text: '#EEF2FF',
      textMuted: '#98A2C8',
      line: '#222C52',
      accent: '#6B8FFF',
      onAccent: '#070B1A',
      accentText: '#7C9CFF',
      danger: '#FF8A80',
    },
    light: {
      background: '#F3F6FF',
      surface: '#FFFFFF',
      text: '#0B1230',
      textMuted: '#4F5980',
      line: '#D6DEF5',
      accent: '#2F5BEA',
      onAccent: '#FFFFFF',
      accentText: '#2F5BEA',
      danger: '#B3261E',
    },
  },
  sunshine: {
    name: 'Sunshine',
    dark: {
      background: '#12100A',
      surface: '#1E1B12',
      text: '#FFF9E8',
      textMuted: '#B8AD8C',
      line: '#332E20',
      accent: '#FFD23F',
      onAccent: '#12100A',
      accentText: '#FFD23F',
      danger: '#FF8A80',
    },
    light: {
      background: '#FFFBEB',
      surface: '#FFFFFF',
      text: '#1F1A06',
      textMuted: '#6B6245',
      line: '#F0E5BC',
      accent: '#FACC15',
      onAccent: '#1F1A06',
      accentText: '#946200',
      danger: '#B3261E',
    },
  },
} as const;

export type ThemeId = keyof typeof Themes;
export type ColorMode = 'dark' | 'light';
export type Palette = { [K in keyof (typeof Themes)['ultraviolet']['dark']]: string };
export type ThemeColor = keyof Palette;

export const THEME_IDS = Object.keys(Themes) as ThemeId[];
export const DEFAULT_THEME: ThemeId = 'ultraviolet';

/** Logo colors, same as the oevFits hanger: used by the app icon and splash. */
export const Logo = { mark: '#8F5BFF', background: '#0B0B0C' } as const;

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && value in Themes;
}

export function paletteFor(theme: ThemeId, mode: ColorMode): Palette {
  return Themes[theme][mode];
}

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
