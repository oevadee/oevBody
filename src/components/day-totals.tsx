import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ProgressRing } from '@/components/progress-ring';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { Macros } from '@/features/food/macros';
import { useDailyTarget } from '@/features/targets/store';
import { progressAgainst, type MacroKey } from '@/features/targets/targets';
import { useTheme } from '@/hooks/use-theme';

const MACROS: { key: Exclude<MacroKey, 'kcal'>; label: string }[] = [
  { key: 'proteinG', label: 'Protein' },
  { key: 'carbsG', label: 'Carbs' },
  { key: 'fatG', label: 'Fat' },
];

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

/** The day's card on Today: a kcal ring and protein / carbs / fat bars. Tap it to edit targets. */
export function DayTotals({ totals, date }: { totals: Macros; date: string }) {
  const target = useDailyTarget(date);
  const theme = useTheme();
  const progress = target ? progressAgainst(totals, target) : null;
  const kcal = progress?.find((p) => p.key === 'kcal');
  const kcalOver = !!kcal && kcal.remaining < 0;

  return (
    <Link href="/targets" asChild>
      <Pressable
        accessibilityLabel={target ? 'Edit daily targets' : 'Set daily targets'}
        style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
        <ProgressRing size={112} stroke={10} ratio={kcal?.ratio ?? 0} color={kcalOver ? theme.danger : theme.accent} track={theme.line}>
          <ThemedText style={styles.ringValue}>{fmt(kcal ? Math.abs(kcal.remaining) : totals.kcal)}</ThemedText>
          <ThemedText type="small" themeColor={kcalOver ? 'danger' : 'textMuted'} style={styles.ringLabel}>
            {!kcal ? 'kcal eaten' : kcalOver ? 'kcal over' : 'kcal left'}
          </ThemedText>
        </ProgressRing>

        <View style={styles.side}>
          {kcal ? (
            <ThemedText type="small" themeColor="textMuted">
              <ThemedText type="smallBold">{fmt(kcal.eaten)}</ThemedText> of {fmt(kcal.target)} kcal
            </ThemedText>
          ) : (
            <ThemedText type="linkPrimary" style={styles.setTargets}>
              Set daily targets
            </ThemedText>
          )}
          {MACROS.map((m) => {
            const p = progress?.find((x) => x.key === m.key);
            const over = !!p && p.remaining < 0;
            return (
              <View key={m.key} style={styles.macro}>
                <View style={styles.macroLabels}>
                  <ThemedText style={styles.macroName}>{m.label}</ThemedText>
                  <ThemedText style={styles.macroValue} themeColor={over ? 'danger' : 'textMuted'}>
                    {p ? `${fmt(p.eaten)} / ${fmt(p.target)} g` : `${fmt(totals[m.key])} g`}
                  </ThemedText>
                </View>
                <View style={[styles.track, { backgroundColor: theme.line }]}>
                  {p && (
                    <View
                      style={[styles.fill, { width: `${Math.min(p.ratio, 1) * 100}%`, backgroundColor: over ? theme.danger : theme.accent }]}
                    />
                  )}
                </View>
              </View>
            );
          })}
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, borderWidth: 1, padding: Spacing.three, flexDirection: 'row', alignItems: 'center', gap: 18 },
  ringValue: { fontSize: 24, lineHeight: 28, fontWeight: 800 },
  ringLabel: { fontSize: 11, lineHeight: 14, fontWeight: 600 },
  side: { flex: 1, gap: 10 },
  setTargets: { lineHeight: 20 },
  macro: { gap: 4 },
  macroLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  macroName: { fontSize: 12, lineHeight: 16, fontWeight: 600 },
  macroValue: { fontSize: 12, lineHeight: 16, fontWeight: 500 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
});
