import { eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DayTotals } from '@/components/day-totals';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { userDb } from '@/db/user/client';
import { mealLog } from '@/db/user/schema';
import { groupByMeal, MEAL_ICONS, MEAL_LABELS, mealSummary, type Meal } from '@/features/diet/meals';
import { sumMacros } from '@/features/food/macros';
import { hasSeenOnboarding } from '@/features/onboarding/store';
import { useTheme } from '@/hooks/use-theme';
import { addDays, dayKey, dayLabel, isDayKey, parseDayKey } from '@/lib/date';

type Entry = typeof mealLog.$inferSelect;

const DATE_FMT = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

export default function TodayScreen() {
  const params = useLocalSearchParams<{ date?: string }>();
  const today = dayKey();
  const date = isDayKey(params.date) ? params.date : today;
  const theme = useTheme();

  // First launch: walk through the app once.
  useEffect(() => {
    if (!hasSeenOnboarding()) router.push('/onboarding');
  }, []);

  const { data: entries } = useLiveQuery(
    userDb.select().from(mealLog).where(eq(mealLog.date, date)).orderBy(mealLog.createdAt),
    [date],
  );
  const totals = sumMacros(entries ?? []);
  const goTo = (day: string) => router.setParams({ date: day === today ? undefined : day });

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.container} edges={['top']}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <ThemedText themeColor="textMuted" style={styles.dateLine}>
                {DATE_FMT.format(parseDayKey(date)).toUpperCase()}
              </ThemedText>
              <View style={styles.dayRow}>
                <RoundButton label="Previous day" onPress={() => goTo(addDays(date, -1))} icon="chevron.left" />
                <Pressable onPress={() => goTo(today)} accessibilityLabel="Go to today" style={styles.dayTitleWrap}>
                  <ThemedText style={styles.dayTitle} numberOfLines={1} adjustsFontSizeToFit>
                    {dayLabel(date, today)}
                  </ThemedText>
                </Pressable>
                <RoundButton label="Next day" onPress={() => goTo(addDays(date, 1))} icon="chevron.right" />
              </View>
            </View>
            <Link href="/settings" asChild>
              <Pressable accessibilityLabel="Settings" style={[styles.gear, { backgroundColor: theme.surface }]}>
                <SymbolView name="gearshape" size={22} tintColor={theme.accentText} />
              </Pressable>
            </Link>
          </View>

          <DayTotals totals={totals} date={date} />

          <View style={styles.grid}>
            {groupByMeal(entries ?? []).map(({ meal, entries: items }) => (
              <MealTile key={meal} meal={meal} date={date} items={items} />
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function RoundButton({ label, icon, onPress }: { label: string; icon: 'chevron.left' | 'chevron.right'; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityLabel={label} hitSlop={6} onPress={onPress} style={[styles.round, { backgroundColor: theme.surface }]}>
      <SymbolView name={icon} size={14} weight="bold" tintColor={theme.accentText} />
    </Pressable>
  );
}

/** One meal as a tile: tap it for the meal's items, or add food straight away. */
function MealTile({ meal, date, items }: { meal: Meal; date: string; items: Entry[] }) {
  const theme = useTheme();
  const label = MEAL_LABELS[meal];
  const summary = mealSummary(items);
  const kcal = sumMacros(items).kcal;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/meal', params: { meal, date } })}
      accessibilityLabel={`${label}, ${items.length ? `${kcal} kcal, ${summary.count}` : 'nothing logged'}`}
      style={({ pressed }) => [styles.tile, { backgroundColor: theme.surface, borderColor: theme.line, opacity: pressed ? 0.85 : 1 }]}>
      <View style={styles.tileTop}>
        <View style={[styles.tileIcon, { backgroundColor: theme.line }]}>
          <SymbolView name={MEAL_ICONS[meal]} size={20} tintColor={theme.accentText} />
        </View>
        <ThemedText themeColor="textMuted" style={styles.tileCount}>
          {summary.count}
        </ThemedText>
      </View>
      <ThemedText style={styles.tileName}>{label}</ThemedText>
      <ThemedText style={styles.tileKcal}>{items.length ? `${kcal} kcal` : '—'}</ThemedText>
      <ThemedText themeColor="textMuted" style={styles.tileItems} numberOfLines={1}>
        {summary.names}
      </ThemedText>
      <View style={styles.tileActions}>
        <Link href={{ pathname: '/photo-log', params: { meal, date } }} asChild>
          <Pressable
            accessibilityLabel={`Add to ${label} from a photo`}
            style={[styles.photoButton, { borderColor: theme.line, backgroundColor: theme.background }]}>
            <SymbolView name="camera" size={18} tintColor={theme.accentText} />
          </Pressable>
        </Link>
        <Link href={{ pathname: '/foods', params: { meal, date } }} asChild>
          <Pressable accessibilityLabel={`Add food to ${label}`} style={[styles.addButton, { backgroundColor: theme.accent }]}>
            <ThemedText style={[styles.addText, { color: theme.onAccent }]}>+ Add</ThemedText>
          </Pressable>
        </Link>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: BottomTabInset + Spacing.three },
  header: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: Spacing.two },
  headerText: { flex: 1, gap: 2 },
  dateLine: { fontSize: 13, lineHeight: 18, fontWeight: 600, letterSpacing: 0.5 },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dayTitleWrap: { flexShrink: 1 },
  dayTitle: { fontSize: 32, lineHeight: 40, fontWeight: 800, letterSpacing: -0.5 },
  round: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  gear: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexBasis: '47%', flexGrow: 1, minHeight: 196, borderRadius: 22, borderWidth: 1, padding: 14, gap: 6 },
  tileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tileIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tileCount: { fontSize: 12, lineHeight: 16, fontWeight: 600 },
  tileName: { fontSize: 15, lineHeight: 20, fontWeight: 700, marginTop: 4 },
  tileKcal: { fontSize: 22, lineHeight: 28, fontWeight: 800 },
  tileItems: { fontSize: 12, lineHeight: 16 },
  tileActions: { flexDirection: 'row', gap: 8, marginTop: 'auto', paddingTop: 4 },
  photoButton: { width: 44, height: 40, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  addButton: { flex: 1, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  addText: { fontSize: 14, lineHeight: 20, fontWeight: 700 },
});
