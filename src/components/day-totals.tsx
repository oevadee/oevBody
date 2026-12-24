import { router } from 'expo-router';
import { radius, spacing, Text, useTheme } from 'oev-design-system/native';
import { StyleSheet, View } from 'react-native';

import { Label } from '@/components/label';
import { ProgressRing } from '@/components/progress-ring';
import { Tap } from '@/components/tap';
import { figures } from '@/constants/figures';
import type { Macros } from '@/features/food/macros';
import { useDailyTarget } from '@/features/targets/store';
import { progressAgainst, type MacroKey } from '@/features/targets/targets';

const MACROS: { key: Exclude<MacroKey, 'kcal'>; label: string }[] = [
  { key: 'proteinG', label: 'Protein' },
  { key: 'carbsG', label: 'Carbs' },
  { key: 'fatG', label: 'Fat' },
];

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

/** The day's card on Today: a kcal ring and protein / carbs / fat bars. Tap it to edit targets. */
export function DayTotals({ totals, date }: { totals: Macros; date: string }) {
  const target = useDailyTarget(date);
  const { colors } = useTheme();
  const progress = target ? progressAgainst(totals, target) : null;
  const kcal = progress?.find((p) => p.key === 'kcal');
  const kcalOver = !!kcal && kcal.remaining < 0;

  return (
    <Tap
      onPress={() => router.push('/targets')}
      accessibilityLabel={target ? 'Edit daily targets' : 'Set daily targets'}
      style={[styles.card, { backgroundColor: colors.surface }]}>
      <ProgressRing size={112} stroke={10} ratio={kcal?.ratio ?? 0} color={kcalOver ? colors.danger : colors.accentText} track={colors.line}>
        <Text style={figures.ring}>{fmt(kcal ? Math.abs(kcal.remaining) : totals.kcal)}</Text>
        <Text variant="caption" color={kcalOver ? 'danger' : 'textMuted'} style={figures.ringLabel}>
          {!kcal ? 'kcal eaten' : kcalOver ? 'kcal over' : 'kcal left'}
        </Text>
      </ProgressRing>

      <View style={styles.side}>
        {kcal ? (
          <Text variant="caption" color="textMuted">
            <Label>{fmt(kcal.eaten)}</Label> of {fmt(kcal.target)} kcal
          </Text>
        ) : (
          <Text color="accent">Set daily targets</Text>
        )}
        {MACROS.map((m) => {
          const p = progress?.find((x) => x.key === m.key);
          const over = !!p && p.remaining < 0;
          return (
            <View key={m.key} style={styles.macro}>
              <View style={styles.macroLabels}>
                <Label>{m.label}</Label>
                <Text variant="caption" color={over ? 'danger' : 'textMuted'}>
                  {p ? `${fmt(p.eaten)} / ${fmt(p.target)} g` : `${fmt(totals[m.key])} g`}
                </Text>
              </View>
              <View style={[styles.track, { backgroundColor: colors.line }]}>
                {p && (
                  <View
                    style={[
                      styles.fill,
                      { width: `${Math.min(p.ratio, 1) * 100}%`, backgroundColor: over ? colors.danger : colors.accentText },
                    ]}
                  />
                )}
              </View>
            </View>
          );
        })}
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  side: { flex: 1, gap: spacing.sm },
  macro: { gap: spacing.xs },
  macroLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  track: { height: 6, borderRadius: radius.full, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full },
});
