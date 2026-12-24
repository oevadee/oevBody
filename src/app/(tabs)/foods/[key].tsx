import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Button, Chip, EmptyState, Screen, spacing, Text } from 'oev-design-system/native';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { Input } from '@/components/input';
import { MacroRow } from '@/components/macro-row';
import { MealPicker } from '@/components/meal-picker';
import { parseFoodKey } from '@/features/diet/food-ref';
import { resolveFood, type LoggableFood } from '@/features/diet/foods';
import { defaultMeal, isMeal, MEAL_LABELS, type Meal } from '@/features/diet/meals';
import { deleteCustomFood, logFood } from '@/features/diet/repo';
import { macrosForAmount } from '@/features/food/macros';
import { dayKey, dayLabel, isDayKey } from '@/lib/date';

/**
 * The food page: per-100 values, an amount, a meal and an Add button.
 * Route params: key (see food-ref.ts), optional meal and date (YYYY-MM-DD) when opened from Today.
 */
export default function FoodScreen() {
  const params = useLocalSearchParams<{ key: string; meal?: string; date?: string }>();
  const db = useSQLiteContext();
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

  if (food === undefined) return <Screen>{null}</Screen>;
  if (food === null) {
    return (
      <Screen>
        <EmptyState
          title="This food is gone"
          body="It is not in the food list any more."
          action={{ label: 'Search foods', onPress: () => router.navigate('/foods') }}
        />
      </Screen>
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
    <Screen scroll style={styles.content}>
      <Stack.Screen options={{ title: food.name }} />
      <View>
        <Text variant="heading">{food.name}</Text>
        {food.brand || food.kind === 'custom' ? (
          <Text variant="caption" color="textMuted">
            {[food.kind === 'custom' ? 'My food' : null, food.brand].filter(Boolean).join(' · ')}
          </Text>
        ) : null}
      </View>

      <Card>
        <Text variant="caption" color="textMuted">
          Per 100 {unit}
        </Text>
        <MacroRow macros={food.per100} />
      </Card>

      <View style={styles.amountRow}>
        <Input
          value={amount}
          onChangeText={(t) => {
            setAmount(t);
            setAdded(null);
          }}
          keyboardType="decimal-pad"
          selectTextOnFocus
          accessibilityLabel={`Amount in ${unit}`}
          style={styles.input}
        />
        <Text>{unit}</Text>
      </View>

      {food.servings.length > 0 && (
        <View style={styles.chips}>
          {food.servings.map((s) => (
            <Chip key={s.label} label={`${s.label} (${s.grams} ${unit})`} onPress={() => setAmount(String(s.grams))} />
          ))}
        </View>
      )}

      <Card>
        <Text variant="caption" color="textMuted">
          For {valid ? grams : 0} {unit}
        </Text>
        <MacroRow macros={macrosForAmount(food.per100, grams)} />
      </Card>

      <MealPicker value={meal} onChange={setMeal} />

      <Button label={`Add to ${MEAL_LABELS[meal]}${date === dayKey() ? '' : ` · ${dayLabel(date)}`}`} onPress={add} disabled={!valid} />
      {added && (
        <Text variant="caption" color="textMuted">
          {added}
        </Text>
      )}

      {food.qualityFlags.includes('approximate') && (
        <Text variant="caption" color="textMuted">
          Sample entry with approximate values, for development only.
        </Text>
      )}
      {food.qualityFlags.includes('kcal_mismatch') && (
        <Text variant="caption" color="textMuted">
          The label’s calories don’t match its macros; double-check the package.
        </Text>
      )}
      {food.kind === 'custom' && <Button label="Delete this food" variant="danger" onPress={confirmDelete} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
