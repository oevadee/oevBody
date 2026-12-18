import { StyleSheet } from 'react-native';

import { MacroRow } from '@/components/macro-row';
import { TargetProgress } from '@/components/target-progress';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { Macros } from '@/features/food/macros';

/**
 * The day's totals card on Today. Kept separate so daily-target progress can be added here
 * without touching the Today screen.
 */
export function DayTotals({ totals, date }: { totals: Macros; date: string }) {
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <MacroRow macros={totals} />
      <TargetProgress totals={totals} date={date} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
});
