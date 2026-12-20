import type { Palette } from '@/constants/theme';
import { useAppearance } from '@/features/appearance/provider';

/** The current palette (chosen theme in the current light/dark mode). Use colors by role. */
export function useTheme(): Palette {
  return useAppearance().palette;
}

