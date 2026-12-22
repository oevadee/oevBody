import { and, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { IconButton, minTouch, radius, Screen, spacing, Text, useTheme, type TextProps } from 'oev-design-system/native';
import { ActionSheetIOS, Pressable, StyleSheet, View } from 'react-native';

import { Label, SectionLabel } from '@/components/label';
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
    <Screen scroll style={styles.content}>
      <View style={styles.header}>
        <View style={[styles.icon, { backgroundColor: colors.surface }]}>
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
        <Pressable
          onPress={searchFood}
          style={[styles.bigButton, { backgroundColor: colors.accent }]}
          accessibilityLabel={`Search food for ${MEAL_LABELS[meal]}`}>
          <SymbolView name="magnifyingglass" size={24} tintColor={colors.onAccent} />
          <Text color="onAccent" style={styles.strong}>
            Search food
          </Text>
        </Pressable>
        <Pressable
          onPress={snapPhoto}
          style={[styles.bigButton, { backgroundColor: colors.surface }]}
          accessibilityLabel={`Add to ${MEAL_LABELS[meal]} from a photo`}>
          <SymbolView name="camera" size={24} tintColor={colors.accentText} />
          <Text style={styles.strong}>Snap a photo</Text>
        </Pressable>
      </View>

      <SectionLabel>LOGGED</SectionLabel>
      {items.length === 0 ? (
        <Text variant="caption" color="textMuted">
          Nothing here yet. Search for a food or recipe, or snap a photo of your plate.
        </Text>
      ) : (
        <>
          {items.map((e) => (
            <EntryCard key={e.id} entry={e} />
          ))}
          <Text variant="caption" color="textMuted" style={styles.hint}>
            Tap an item to move or delete it.
          </Text>
        </>
      )}
    </Screen>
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
    <Pressable onPress={openActions} accessibilityHint="Move or delete" style={[styles.entry, { backgroundColor: colors.surface }]}>
      <View style={styles.entryText}>
        <Text style={styles.strong} numberOfLines={2}>
          {entry.name}
        </Text>
        <View style={styles.chips}>
          <Tag>
            {entry.grams} {entry.unit}
          </Tag>
          <Tag color="textMuted">
            P {entry.proteinG} · C {entry.carbsG} · F {entry.fatG}
          </Tag>
        </View>
      </View>
      <Text style={styles.strong}>{entry.kcal}</Text>
    </Pressable>
  );
}

/** A small fact about a logged item. Lighter than a Chip, which looks tappable. */
function Tag({ style, ...props }: TextProps) {
  const { colors } = useTheme();
  return <Label {...props} style={[styles.tag, { backgroundColor: colors.line }, style]} />;
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  flex: { flex: 1 },
  strong: { fontWeight: '600' },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: spacing.md },
  bigButton: { flex: 1, minHeight: 96, borderRadius: radius.lg, padding: spacing.md, justifyContent: 'space-between' },
  hint: { textAlign: 'center' },
  entry: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.lg, padding: spacing.md },
  entryText: { flex: 1, gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tag: { paddingVertical: spacing.xs / 2, paddingHorizontal: spacing.sm, borderRadius: radius.sm, overflow: 'hidden' },
});
