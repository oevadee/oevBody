import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { CoachReply } from '@/features/coach/coach';
import { formatTarget, weekdayName } from '@/features/training/plan';
import { useTheme } from '@/hooks/use-theme';

/** The coach's proposed week, one card per training day. */
export function CoachPlanPreview({ reply }: { reply: CoachReply }) {
  const theme = useTheme();
  return (
    <>
      {reply.days.map((d) => (
        <View key={d.weekday} style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            {weekdayName(d.weekday).toUpperCase()} · {d.title}
          </ThemedText>
          {d.exercises.map((e, i) => (
            <View key={i} style={styles.row}>
              <ThemedText type="small" style={styles.flex} numberOfLines={1}>
                {e.name}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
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
