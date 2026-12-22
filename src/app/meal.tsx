import { and, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useTheme } from 'oev-design-system';
import { ActionSheetIOS, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { userDb } from '@/db/user/client';
import { mealLog } from '@/db/user/schema';
import { isMeal, MEAL_ICONS, MEAL_LABELS, MEALS, type Meal } from '@/features/diet/meals';
import { deleteLogEntry, moveLogEntry } from '@/features/diet/repo';
import { sumMacros } from '@/features/food/macros';
import { dayKey, isDayKey } from '@/lib/date';

type Entry = typeof mealLog.$inferSelect;

/** Sheet opened from a meal tile on Today: add food to the meal, and see or change what's logged. */
export default function MealScreen() {
  const params = useLocalSearchParams<{ meal?: string; date?: string }>();
  const meal: Meal = isMeal(params.meal) ? params.meal : 'breakfast';
  const date = isDayKey(params.date) ? params.date : dayKey();
  const { colors } = useTheme();

  const { data: entries } = useLiveQuery(
    userDb
      .select()
      .from(mealLog)
      .where(and(eq(mealLog.date, date), eq(mealLog.meal, meal)))
      .orderBy(mealLog.createdAt),
    [date, meal],
  );
  const items = entries ?? [];
  const t = sumMacros(items);

  // Foods is a tab: close the sheet first, then switch to it.
  const searchFood = () => {
    router.back();
    router.navigate({ pathname: '/foods', params: { meal, date } });
  };
  const snapPhoto = () => router.push({ pathname: '/photo-log', params: { meal, date } });

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={[styles.icon, { backgroundColor: colors.surface }]}>
            <SymbolView name={MEAL_ICONS[meal]} size={26} tintColor={colors.accentText} />
          </View>
          <View style={styles.flex}>
            <ThemedText style={styles.title}>{MEAL_LABELS[meal]}</ThemedText>
            <ThemedText type="small" themeColor="textMuted">
              {t.kcal} kcal · P {t.proteinG} · C {t.carbsG} · F {t.fatG}
            </ThemedText>
          </View>
          <Pressable accessibilityLabel="Close" onPress={() => router.back()} style={[styles.close, { backgroundColor: colors.surface }]}>
            <SymbolView name="xmark" size={14} weight="bold" tintColor={colors.textMuted} />
          </Pressable>
        </View>

        <View style={styles.actions}>
          <Pressable onPress={searchFood} style={[styles.bigButton, { backgroundColor: colors.accent }]} accessibilityLabel={`Search food for ${MEAL_LABELS[meal]}`}>
            <SymbolView name="magnifyingglass" size={24} tintColor={colors.onAccent} />
            <ThemedText style={[styles.bigLabel, { color: colors.onAccent }]}>Search food</ThemedText>
          </Pressable>
          <Pressable
            onPress={snapPhoto}
            style={[styles.bigButton, { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1 }]}
            accessibilityLabel={`Add to ${MEAL_LABELS[meal]} from a photo`}>
            <SymbolView name="camera" size={24} tintColor={colors.accentText} />
            <ThemedText style={styles.bigLabel}>Snap a photo</ThemedText>
          </Pressable>
        </View>

        <ThemedText themeColor="textMuted" style={styles.section}>
          LOGGED
        </ThemedText>
        {items.length === 0 ? (
          <ThemedText type="small" themeColor="textMuted">
            Nothing here yet. Search for a food or recipe, or snap a photo of your plate.
          </ThemedText>
        ) : (
          <>
            {items.map((e) => (
              <EntryCard key={e.id} entry={e} />
            ))}
            <ThemedText type="small" themeColor="textMuted" style={styles.hint}>
              Tap an item to move or delete it.
            </ThemedText>
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

function EntryCard({ entry }: { entry: Entry }) {
  const { colors } = useTheme();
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
    <Pressable
      onPress={openActions}
      accessibilityHint="Move or delete"
      style={[styles.entry, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <View style={styles.entryText}>
        <ThemedText style={styles.entryName} numberOfLines={2}>
          {entry.name}
        </ThemedText>
        <View style={styles.chips}>
          <ThemedText style={[styles.chip, { backgroundColor: colors.line }]}>
            {entry.grams} {entry.unit}
          </ThemedText>
          <ThemedText themeColor="textMuted" style={[styles.chip, { backgroundColor: colors.line }]}>
            P {entry.proteinG} · C {entry.carbsG} · F {entry.fatG}
          </ThemedText>
        </View>
      </View>
      <ThemedText style={styles.entryKcal}>{entry.kcal}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, paddingTop: Spacing.four, gap: Spacing.three },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 26, lineHeight: 32, fontWeight: 800 },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 12 },
  bigButton: { flex: 1, height: 96, borderRadius: 20, padding: 14, justifyContent: 'space-between' },
  bigLabel: { fontSize: 16, lineHeight: 22, fontWeight: 700 },
  section: { fontSize: 12, lineHeight: 16, fontWeight: 700, letterSpacing: 0.7, marginTop: Spacing.one },
  hint: { textAlign: 'center' },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, borderWidth: 1, paddingVertical: 12, paddingHorizontal: 14 },
  entryText: { flex: 1, gap: 6 },
  entryName: { fontSize: 15, lineHeight: 20, fontWeight: 600 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { fontSize: 11, lineHeight: 14, fontWeight: 600, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 8, overflow: 'hidden' },
  entryKcal: { fontSize: 16, lineHeight: 22, fontWeight: 800 },
});
