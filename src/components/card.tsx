import { radius, spacing, useTheme } from 'oev-design-system/native';
import { StyleSheet, View, type ViewProps } from 'react-native';

/** A group of related content on the surface color. */
export function Card({ style, ...props }: ViewProps) {
  const { colors } = useTheme();
  return <View {...props} style={[styles.card, { backgroundColor: colors.surface }, style]} />;
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderCurve: 'continuous', padding: spacing.md, gap: spacing.sm },
});
