import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { Macros } from '@/features/food/macros';

/** kcal · P · C · F in one row. */
export function MacroRow({ macros }: { macros: Macros }) {
  return (
    <View style={styles.row}>
      <Cell label="kcal" value={String(macros.kcal)} />
      <Cell label="Protein" value={`${macros.proteinG} g`} />
      <Cell label="Carbs" value={`${macros.carbsG} g`} />
      <Cell label="Fat" value={`${macros.fatG} g`} />
    </View>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.cell}>
      <ThemedText type="smallBold">{value}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  cell: { flex: 1, alignItems: 'center' },
});
