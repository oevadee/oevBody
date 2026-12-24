import { eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { IconButton, minTouch, radius, Screen, spacing, Text, useTheme } from 'oev-design-system/native';
import { StyleSheet, View } from 'react-native';

import { Label } from '@/components/label';
import { DayTotals } from '@/components/day-totals';
import { Tap } from '@/components/tap';
import { userDb } from '@/db/user/client';
import { mealLog } from '@/db/user/schema';
import { groupByMeal, MEAL_ICONS, MEAL_LABELS, mealSummary, type Meal } from '@/features/diet/meals';
import { sumMacros } from '@/features/food/macros';
import { addDays, dayKey, isDayKey, parseDayKey } from '@/lib/date';

type Entry = typeof mealLog.$inferSelect;

const DATE_FMT = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

export default function TodayScreen() {
  const params = useLocalSearchParams<{ date?: string }>();
  const today = dayKey();
  const date = isDayKey(params.date) ? params.date : today;

  const { data: entries } = useLiveQuery(userDb.select().from(mealLog).where(eq(mealLog.date, date)).orderBy(mealLog.createdAt), [date]);
  const totals = sumMacros(entries ?? []);
  const goTo = (day: string) => router.setParams({ date: day === today ? undefined : day });

  return (
    <Screen scroll style={styles.content}>
      <View style={styles.header}>
        <IconButton icon="chevron.left" label="Previous day" size={minTouch} onPress={() => goTo(addDays(date, -1))} />
        <Tap onPress={() => goTo(today)} disabled={date === today} accessibilityHint={date === today ? undefined : 'Goes back to today'} style={styles.day}>
          <Text variant="heading" numberOfLines={1} adjustsFontSizeToFit>
            {DATE_FMT.format(parseDayKey(date))}
          </Text>
          {date === today ? null : (
            <Text variant="caption" color="accent">
              Back to today
            </Text>
          )}
        </Tap>
        <IconButton icon="chevron.right" label="Next day" size={minTouch} onPress={() => goTo(addDays(date, 1))} />
      </View>

      <DayTotals totals={totals} date={date} />

      <View style={styles.grid}>
        {groupByMeal(entries ?? []).map(({ meal, entries: items }) => (
          <MealTile key={meal} meal={meal} date={date} items={items} />
        ))}
      </View>
    </Screen>
  );
}

/** One meal as a tile: tap it to add food or see what's logged. */
function MealTile({ meal, date, items }: { meal: Meal; date: string; items: Entry[] }) {
  const { colors } = useTheme();
  const label = MEAL_LABELS[meal];
  const summary = mealSummary(items);
  const kcal = sumMacros(items).kcal;

  return (
    <Tap
      onPress={() => router.push({ pathname: '/meal', params: { meal, date } })}
      accessibilityLabel={`${label}, ${items.length ? `${kcal} kcal, ${summary.count}` : 'nothing logged'}`}
      style={[styles.tile, { backgroundColor: colors.surface }]}>
      <View style={styles.tileTop}>
        <View style={[styles.tileIcon, { backgroundColor: colors.accentSoft }]}>
          <SymbolView name={MEAL_ICONS[meal]} size={20} tintColor={colors.accentText} />
        </View>
        <Text variant="caption" color="textMuted">
          {summary.count}
        </Text>
      </View>
      <Label style={styles.tileName}>{label}</Label>
      <Text variant="heading">{items.length ? `${kcal} kcal` : '—'}</Text>
      <Text variant="caption" color="textMuted" numberOfLines={1}>
        {summary.names}
      </Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  day: { flex: 1, minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: { flexBasis: '45%', flexGrow: 1, minHeight: 150, borderRadius: radius.lg, borderCurve: 'continuous', padding: spacing.md, gap: spacing.xs },
  tileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tileIcon: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  tileName: { marginTop: spacing.xs },
});
