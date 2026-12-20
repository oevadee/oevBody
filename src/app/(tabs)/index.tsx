import { eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { ActionSheetIOS, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';

import { DayTotals } from '@/components/day-totals';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { userDb } from '@/db/user/client';
import { mealLog } from '@/db/user/schema';
import { groupByMeal, MEAL_LABELS, MEALS, type Meal } from '@/features/diet/meals';
import { deleteLogEntry, moveLogEntry } from '@/features/diet/repo';
import { sumMacros } from '@/features/food/macros';
import { useTheme } from '@/hooks/use-theme';
import { addDays, dayKey, dayLabel, isDayKey } from '@/lib/date';

type Entry = typeof mealLog.$inferSelect;

export default function TodayScreen() {
  const params = useLocalSearchParams<{ date?: string }>();
  const today = dayKey();
  const date = isDayKey(params.date) ? params.date : today;
  const theme = useTheme();

  const { data: entries } = useLiveQuery(
    userDb.select().from(mealLog).where(eq(mealLog.date, date)).orderBy(mealLog.createdAt),
    [date],
  );
  const totals = sumMacros(entries ?? []);
  const goTo = (day: string) => router.setParams({ date: day === today ? undefined : day });

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.dayRow}>
            <Pressable accessibilityLabel="Previous day" hitSlop={12} onPress={() => goTo(addDays(date, -1))}>
              <ThemedText type="subtitle">‹</ThemedText>
            </Pressable>
            <Pressable onPress={() => goTo(today)} accessibilityLabel="Go to today">
              <ThemedText type="subtitle">{dayLabel(date, today)}</ThemedText>
            </Pressable>
            <View style={styles.dayRight}>
              <Pressable accessibilityLabel="Next day" hitSlop={12} onPress={() => goTo(addDays(date, 1))}>
                <ThemedText type="subtitle">›</ThemedText>
              </Pressable>
              <Link href="/settings" asChild>
                <Pressable accessibilityLabel="Settings" hitSlop={12}>
                  <SymbolView name="gearshape" size={22} tintColor={theme.accentText} />
                </Pressable>
              </Link>
            </View>
          </View>

          <DayTotals totals={totals} date={date} />

          {groupByMeal(entries ?? []).map(({ meal, entries: items }) => (
            <View key={meal} style={styles.meal}>
              <View style={styles.mealHeader}>
                <ThemedText type="smallBold">
                  {MEAL_LABELS[meal]}
                  {items.length ? `  ·  ${sumMacros(items).kcal} kcal` : ''}
                </ThemedText>
                <View style={styles.mealActions}>
                  <Link href={{ pathname: '/photo-log', params: { meal, date } }} asChild>
                    <Pressable hitSlop={8} accessibilityLabel={`Add to ${MEAL_LABELS[meal]} from a photo`}>
                      <ThemedText type="linkPrimary">Photo</ThemedText>
                    </Pressable>
                  </Link>
                  <Link href={{ pathname: '/foods', params: { meal, date } }} asChild>
                    <Pressable hitSlop={8} accessibilityLabel={`Add to ${MEAL_LABELS[meal]}`}>
                      <ThemedText type="linkPrimary">+ Add</ThemedText>
                    </Pressable>
                  </Link>
                </View>
              </View>
              {items.map((entry) => (
                <EntryRow key={entry.id} entry={entry} borderColor={theme.surface} />
              ))}
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function EntryRow({ entry, borderColor }: { entry: Entry; borderColor: string }) {
  const openActions = () => {
    const otherMeals = MEALS.filter((m) => m !== entry.meal);
    const options = ['Delete', ...otherMeals.map((m) => `Move to ${MEAL_LABELS[m]}`), 'Cancel'];
    ActionSheetIOS.showActionSheetWithOptions(
      { title: entry.name, options, destructiveButtonIndex: 0, cancelButtonIndex: options.length - 1 },
      (i) => {
        if (i === 0) deleteLogEntry(entry.id);
        else if (i < options.length - 1) moveLogEntry(entry.id, otherMeals[i - 1] as Meal);
      },
    );
  };

  return (
    <Pressable onLongPress={openActions} delayLongPress={300} style={[styles.entry, { borderTopColor: borderColor }]}>
      <View style={styles.entryText}>
        <ThemedText numberOfLines={1}>{entry.name}</ThemedText>
        <ThemedText type="small" themeColor="textMuted">
          {entry.grams} {entry.unit} · P {entry.proteinG} · C {entry.carbsG} · F {entry.fatG}
        </ThemedText>
      </View>
      <ThemedText type="smallBold">{entry.kcal} kcal</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.four, paddingBottom: BottomTabInset + Spacing.three },
  dayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayRight: { flexDirection: 'row', alignItems: 'center', gap: Spacing.four },
  meal: { gap: Spacing.one },
  mealHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mealActions: { flexDirection: 'row', gap: Spacing.four },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  entryText: { flex: 1 },
});
