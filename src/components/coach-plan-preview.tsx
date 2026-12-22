import { useTheme } from 'oev-design-system';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { CoachReply } from '@/features/coach/coach';
import { formatTarget, weekdayName } from '@/features/training/plan';

/** The coach's proposed week, one card per training day. */
export function CoachPlanPreview({ reply }: { reply: CoachReply }) {
  const { colors } = useTheme();
  return (
    <>
      {reply.days.map((d) => (
        <View key={d.weekday} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1 }]}>
          <ThemedText type="smallBold" themeColor="textMuted">
            {weekdayName(d.weekday).toUpperCase()} · {d.title}
          </ThemedText>
          {d.exercises.map((e, i) => (
            <View key={i} style={styles.row}>
              <ThemedText type="small" style={styles.flex} numberOfLines={1}>
                {e.name}
              </ThemedText>
              <ThemedText type="small" themeColor="textMuted">
                {formatTarget(e)}
              </ThemedText>
            </View>
          ))}
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.one },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
});
