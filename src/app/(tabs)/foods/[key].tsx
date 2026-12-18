import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { MacroRow } from '@/components/macro-row';
import { MealPicker } from '@/components/meal-picker';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { parseFoodKey } from '@/features/diet/food-ref';
import { resolveFood, type LoggableFood } from '@/features/diet/foods';
import { defaultMeal, isMeal, MEAL_LABELS, type Meal } from '@/features/diet/meals';
import { deleteCustomFood, logFood } from '@/features/diet/repo';
import { macrosForAmount } from '@/features/food/macros';
import { useTheme } from '@/hooks/use-theme';
import { dayKey, dayLabel, isDayKey } from '@/lib/date';

/**
 * The food page: per-100 values, an amount, a meal and an Add button.
 * Route params: key (see food-ref.ts), optional meal and date (YYYY-MM-DD) when opened from Today.
 */
export default function FoodScreen() {
  const params = useLocalSearchParams<{ key: string; meal?: string; date?: string }>();
  const db = useSQLiteContext();
  const theme = useTheme();
  const [food, setFood] = useState<LoggableFood | null | undefined>(undefined);
  const [amount, setAmount] = useState('100');
  const [meal, setMeal] = useState<Meal>(isMeal(params.meal) ? params.meal : defaultMeal());
  const [added, setAdded] = useState<string | null>(null);
  const date = isDayKey(params.date) ? params.date : dayKey();
  const cameFromToday = isMeal(params.meal);

  useEffect(() => {
    resolveFood(db, params.key).then((f) => {
      setFood(f);
      if (f?.servings[0]) setAmount(String(f.servings[0].grams));
    });
  }, [db, params.key]);

  if (food === undefined) return <ThemedView style={styles.container} />;
  if (food === null) {
    return (
      <ThemedView style={[styles.container, styles.content]}>
        <ThemedText>This food is no longer available.</ThemedText>
      </ThemedView>
    );
  }

  const unit = food.basis;
  const grams = Number(amount.replace(',', '.'));
  const valid = Number.isFinite(grams) && grams > 0 && grams < 10000;

  const add = async () => {
    if (!valid) return;
    await logFood(food, grams, meal, date);
    if (cameFromToday) {
      // Back to the search list, then to Today on the day we logged for.
      if (router.canDismiss()) router.dismissAll();
      router.navigate({ pathname: '/', params: date === dayKey() ? {} : { date } });
    } else {
      setAdded(`Added ${grams} ${unit} to ${MEAL_LABELS[meal]}, ${dayLabel(date).toLowerCase()}.`);
    }
  };

  const confirmDelete = () => {
    const ref = parseFoodKey(food.key);
    if (ref?.kind !== 'custom') return;
    Alert.alert('Delete this food?', 'Meals you already logged keep their numbers.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteCustomFood(ref.id);
          router.back();
        },
      },
    ]);
  };

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: food.name }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}>
        <View>
          <ThemedText type="smallBold">{food.name}</ThemedText>
          {food.brand || food.kind === 'custom' ? (
            <ThemedText type="small" themeColor="textSecondary">
              {[food.kind === 'custom' ? 'My food' : null, food.brand].filter(Boolean).join(' · ')}
            </ThemedText>
          ) : null}
        </View>

        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="small" themeColor="textSecondary">
            Per 100 {unit}
          </ThemedText>
          <MacroRow macros={food.per100} />
        </ThemedView>

        <View style={styles.amountRow}>
          <TextInput
            value={amount}
            onChangeText={(t) => {
              setAmount(t);
              setAdded(null);
            }}
            keyboardType="decimal-pad"
            selectTextOnFocus
            accessibilityLabel={`Amount in ${unit}`}
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />
          <ThemedText>{unit}</ThemedText>
        </View>

        {food.servings.length > 0 && (
          <View style={styles.chips}>
            {food.servings.map((s) => (
              <Pressable
                key={s.label}
                onPress={() => setAmount(String(s.grams))}
                style={[styles.chip, { backgroundColor: theme.backgroundSelected }]}>
                <ThemedText type="small">
                  {s.label} ({s.grams} {unit})
                </ThemedText>
              </Pressable>
            ))}
          </View>
        )}

        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="small" themeColor="textSecondary">
            For {valid ? grams : 0} {unit}
          </ThemedText>
          <MacroRow macros={macrosForAmount(food.per100, grams)} />
        </ThemedView>

        <MealPicker value={meal} onChange={setMeal} />

        <Pressable
          onPress={add}
          disabled={!valid}
          accessibilityRole="button"
          style={[styles.button, { backgroundColor: theme.text, opacity: valid ? 1 : 0.4 }]}>
          <ThemedText type="smallBold" style={{ color: theme.background }}>
            Add to {MEAL_LABELS[meal]}
            {date === dayKey() ? '' : ` · ${dayLabel(date)}`}
          </ThemedText>
        </Pressable>
        {added && (
          <ThemedText type="small" themeColor="textSecondary">
            {added}
          </ThemedText>
        )}

        {food.qualityFlags.includes('approximate') && (
          <ThemedText type="small" themeColor="textSecondary">
            Sample entry with approximate values, for development only.
          </ThemedText>
        )}
        {food.qualityFlags.includes('kcal_mismatch') && (
          <ThemedText type="small" themeColor="textSecondary">
            The label’s calories don’t match its macros; double-check the package.
          </ThemedText>
        )}
        {food.kind === 'custom' && (
          <Pressable onPress={confirmDelete} accessibilityRole="button">
            <ThemedText type="small" style={styles.destructive}>
              Delete this food
            </ThemedText>
          </Pressable>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  input: { flex: 1, borderRadius: 12, paddingHorizontal: Spacing.three, paddingVertical: 12, fontSize: 17 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { borderRadius: 999, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  button: { borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  destructive: { color: '#D93025' },
});
