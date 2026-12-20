import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { Macros } from '@/features/food/macros';
import { useDailyTarget } from '@/features/targets/store';
import { progressAgainst, type MacroKey } from '@/features/targets/targets';
import { useTheme } from '@/hooks/use-theme';

const LABELS: Record<MacroKey, string> = { kcal: 'Calories', proteinG: 'Protein', carbsG: 'Carbs', fatG: 'Fat' };

/** Eaten vs. target bars for the day, or a prompt to set targets when none exist yet. */
export function TargetProgress({ totals, date }: { totals: Macros; date: string }) {
  const target = useDailyTarget(date);
  const theme = useTheme();

  if (!target) {
    return (
      <Link href="/targets" asChild>
        <Pressable>
          <ThemedText type="linkPrimary">Set daily targets</ThemedText>
        </Pressable>
      </Link>
    );
  }

  return (
    <View style={styles.list}>
      {progressAgainst(totals, target).map((p) => {
        const unit = p.key === 'kcal' ? 'kcal' : 'g';
        const over = p.remaining < 0;
        return (
          <View key={p.key} style={styles.item}>
            <View style={styles.labels}>
              <ThemedText type="smallBold">{LABELS[p.key]}</ThemedText>
              <ThemedText type="small" themeColor={over ? 'danger' : 'textMuted'}>
                {p.eaten} / {p.target} {unit}
                {' · '}
                {over ? `${-p.remaining} ${unit} over` : `${p.remaining} ${unit} left`}
              </ThemedText>
            </View>
            <View style={[styles.track, { backgroundColor: theme.line }]}>
              <View
                style={[
                  styles.fill,
                  { width: `${Math.min(p.ratio, 1) * 100}%`, backgroundColor: over ? theme.danger : theme.accent },
                ]}
              />
            </View>
          </View>
        );
      })}
      <Link href="/targets" asChild>
        <Pressable style={styles.edit} hitSlop={8}>
          <ThemedText type="linkPrimary">Edit targets</ThemedText>
        </Pressable>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.three },
  item: { gap: Spacing.one },
  labels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  edit: { alignSelf: 'flex-end' },
});
