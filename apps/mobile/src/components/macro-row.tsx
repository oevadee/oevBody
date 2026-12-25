import type { Macros } from '@oevbody/core/food/macros';
import { spacing, Text } from 'oev-design-system/native';
import { StyleSheet, View } from 'react-native';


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
      <Text numberOfLines={1} adjustsFontSizeToFit style={styles.value}>
        {value}
      </Text>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  cell: { flex: 1, alignItems: 'center' },
  value: { fontWeight: '700' },
});
