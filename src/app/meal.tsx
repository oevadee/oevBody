import { and, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Button, EmptyState, IconButton, minTouch, radius, Screen, spacing, Text, useTheme } from 'oev-design-system/native';
import { useState } from 'react';
import { ActionSheetIOS, ActivityIndicator, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { Tap } from '@/components/tap';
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

  const [attempt, setAttempt] = useState(0);
  const { data: entries, error, updatedAt } = useLiveQuery(
    userDb
      .select()
      .from(mealLog)
      .where(and(eq(mealLog.date, date), eq(mealLog.meal, meal)))
      .orderBy(mealLog.createdAt),
    [date, meal, attempt],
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
    <Screen scroll style={styles.content}>
      <View style={styles.header}>
        <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}>
          <SymbolView name={MEAL_ICONS[meal]} size={26} tintColor={colors.accentText} />
        </View>
        <View style={styles.flex}>
          <Text variant="title">{MEAL_LABELS[meal]}</Text>
          <Text variant="caption" color="textMuted">
            {t.kcal} kcal · P {t.proteinG} · C {t.carbsG} · F {t.fatG}
          </Text>
        </View>
        <IconButton icon="xmark" label="Close" size={minTouch} onPress={() => router.back()} />
      </View>

      <View style={styles.actions}>
        <Button label="Search food" icon="magnifyingglass" accessibilityLabel={`Search food for ${MEAL_LABELS[meal]}`} onPress={searchFood} />
        <Button
          label="Snap a photo"
          icon="camera"
          variant="soft"
          accessibilityLabel={`Add to ${MEAL_LABELS[meal]} from a photo`}
          onPress={snapPhoto}
        />
      </View>

      {items.length === 0 && error && !updatedAt ? (
        <EmptyState
          title="This meal did not load"
          body="Try again. If that does not help, close oevBody and open it again."
          action={{ label: 'Try again', onPress: () => setAttempt((n) => n + 1) }}
        />
      ) : items.length === 0 && !updatedAt ? (
        <ActivityIndicator color={colors.textMuted} accessibilityLabel="Loading" style={styles.spinner} />
      ) : items.length === 0 ? (
        <EmptyState title="Nothing logged yet" body="Search for a food or recipe, or snap a photo of your plate." />
      ) : (
        <Card>
          <View>
            <Text variant="heading">Logged</Text>
            <Text variant="caption" color="textMuted">
              Tap a food to move or delete it.
            </Text>
          </View>
          {items.map((e) => (
            <EntryRow key={e.id} entry={e} />
          ))}
        </Card>
      )}
    </Screen>
  );
}

function EntryRow({ entry }: { entry: Entry }) {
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
    <Tap onPress={openActions} accessibilityHint="Move or delete" style={[styles.entry, { borderTopColor: colors.line }]}>
      <View style={styles.flex}>
        <Text numberOfLines={2}>{entry.name}</Text>
        <Text variant="caption" color="textMuted">
          {entry.grams} {entry.unit} · P {entry.proteinG} · C {entry.carbsG} · F {entry.fatG}
        </Text>
      </View>
      <Text>{entry.kcal} kcal</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  flex: { flex: 1 },
  spinner: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', borderCurve: 'continuous' },
  actions: { gap: spacing.sm },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouch,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
