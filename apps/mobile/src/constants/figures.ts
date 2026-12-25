import type { TextStyle } from 'react-native';

/** Number and label sizes that the design system's text scale does not have. */
export const figures = {
  /** The rep counter over the camera, read from a few steps away. */
  counter: { fontSize: 48, lineHeight: 52, fontWeight: '600' },
  /** The kcal inside the day's ring, and its label. */
  ring: { fontSize: 24, lineHeight: 28, fontWeight: '800' },
  ringLabel: { fontSize: 11, lineHeight: 14, fontWeight: '600' },
  /** Workout names in the seven narrow days of the week strip. */
  dayTag: { fontSize: 10, lineHeight: 13, fontWeight: '600' },
} as const satisfies Record<string, TextStyle>;
