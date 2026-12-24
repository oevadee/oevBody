import { minTouch, spacing, Text, useTheme } from 'oev-design-system/native';
import { StyleSheet } from 'react-native';

import { Tap } from '@/components/tap';

/** One item of a list that opens it: a name, a muted line below and a hairline under both. */
export function ListRow({ title, subtitle, onPress }: { title: string; subtitle: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Tap onPress={onPress} style={[styles.row, { borderBottomColor: colors.line }]}>
      <Text numberOfLines={1}>{title}</Text>
      <Text variant="caption" color="textMuted" numberOfLines={1}>
        {subtitle}
      </Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: minTouch, justifyContent: 'center', paddingVertical: spacing.sm + spacing.xs, borderBottomWidth: StyleSheet.hairlineWidth },
});
