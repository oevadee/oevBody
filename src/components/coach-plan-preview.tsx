import { spacing, Text } from 'oev-design-system/native';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { SectionLabel } from '@/components/label';
import type { CoachReply } from '@/features/coach/coach';
import { formatTarget, weekdayName } from '@/features/training/plan';

/** The coach's proposed week, one card per training day. */
export function CoachPlanPreview({ reply }: { reply: CoachReply }) {
  return (
    <>
      {reply.days.map((d) => (
        <Card key={d.weekday}>
          <SectionLabel>
            {weekdayName(d.weekday).toUpperCase()} · {d.title}
          </SectionLabel>
          {d.exercises.map((e, i) => (
            <View key={i} style={styles.row}>
              <Text variant="caption" style={styles.flex} numberOfLines={1}>
                {e.name}
              </Text>
              <Text variant="caption" color="textMuted">
                {formatTarget(e)}
              </Text>
            </View>
          ))}
        </Card>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});
