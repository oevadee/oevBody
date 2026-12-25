import { spacing, Text } from 'oev-design-system/native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

/** A label above something that is not one text field, in the look of the label of a `TextField`. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ field: { gap: spacing.xs } });
