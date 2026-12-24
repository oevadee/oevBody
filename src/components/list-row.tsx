import { minTouch, spacing, Text, useTheme } from 'oev-design-system/native';
import { StyleSheet } from 'react-native';

import { Tap } from '@/components/tap';

/** One item of a list that opens it: a name and a muted line below. A hairline separates it from the row above. */
export function ListRow({ title, subtitle, isFirst, onPress }: { title: string; subtitle: string; isFirst: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Tap onPress={onPress} style={[styles.row, !isFirst && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line }]}>
      <Text numberOfLines={1}>{title}</Text>
      <Text variant="caption" color="textMuted" numberOfLines={1}>
        {subtitle}
      </Text>
    </Tap>
  );
}

const styles = StyleSheet.create({ row: { minHeight: minTouch, justifyContent: 'center', paddingVertical: spacing.sm + spacing.xs } });
