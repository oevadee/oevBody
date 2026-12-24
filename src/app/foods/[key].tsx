import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Button, Chip, EmptyState, Screen, spacing, Text, useTheme } from 'oev-design-system/native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { Input } from '@/components/input';
import { Label } from '@/components/label';
import { MacroRow } from '@/components/macro-row';
import { MealPicker } from '@/components/meal-picker';
import { parseFoodKey } from '@/features/diet/food-ref';
import { resolveFood, type LoggableFood } from '@/features/diet/foods';
import { defaultMeal, isMeal, MEAL_LABELS, type Meal } from '@/features/diet/meals';
import { deleteCustomFood, logFood } from '@/features/diet/repo';
import { macrosForAmount } from '@/features/food/macros';
import { alertFailed } from '@/lib/alert-failed';
import { dayKey, dayLabel, isDayKey } from '@/lib/date';

/**
 * The food page: per-100 values, an amount, a meal and an Add button.
 * Route params: key (see food-ref.ts), optional meal and date (YYYY-MM-DD) when opened from Today.
 */
export default function FoodScreen() {
  const params = useLocalSearchParams<{ key: string; meal?: string; date?: string }>();
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [food, setFood] = useState<LoggableFood | null | undefined | 'failed'>(undefined);
  const [attempt, setAttempt] = useState(0);
  const [amount, setAmount] = useState('100');
  const [meal, setMeal] = useState<Meal>(isMeal(params.meal) ? params.meal : defaultMeal());
  const [added, setAdded] = useState<string | null>(null);
  const date = isDayKey(params.date) ? params.date : dayKey();
  const cameFromToday = isMeal(params.meal);

  useEffect(() => {
    resolveFood(db, params.key).then(
      (f) => {
        setFood(f);
        if (f?.servings[0]) setAmount(String(f.servings[0].grams));
      },
      (e) => {
        console.warn('Food did not load', e);
        setFood('failed');
      },
    );
  }, [db, params.key, attempt]);

  if (food === undefined) {
    return (
      <Screen>
        <ActivityIndicator color={colors.textMuted} accessibilityLabel="Loading" style={styles.spinner} />
      </Screen>
    );
  }
  if (food === 'failed') {
    return (
      <Screen>
        <EmptyState
          title="This food did not load"
          body="Try again. If that does not help, close oevBody and open it again."
          action={{
            label: 'Try again',
            onPress: () => {
              setFood(undefined);
              setAttempt((n) => n + 1);
            },
          }}
        />
      </Screen>
    );
  }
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
    try {
      await logFood(food, grams, meal, date);
    } catch (e) {
      alertFailed('Couldn’t add this food', e);
      return;
    }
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
          try {
            await deleteCustomFood(ref.id);
            router.back();
          } catch (e) {
            alertFailed('Couldn’t delete this food', e);
          }
        },
      },
    ]);
  };

  return (
    <Screen scroll style={styles.content}>
      <View style={styles.head}>
        <Text variant="title" style={styles.centered}>
          {food.name}
        </Text>
        {food.brand || food.kind === 'custom' ? (
          <Text variant="caption" color="textMuted" style={styles.centered}>
            {[food.kind === 'custom' ? 'My food' : null, food.brand].filter(Boolean).join(' · ')}
          </Text>
        ) : null}
      </View>

      <Card>
        <Text variant="heading">Per 100 {unit}</Text>
        <MacroRow macros={food.per100} />
        {food.qualityFlags.includes('approximate') && (
          <Text variant="caption" color="textMuted">
            Sample entry with approximate values, for development only.
          </Text>
        )}
        {food.qualityFlags.includes('kcal_mismatch') && (
          <Text variant="caption" color="textMuted">
            The calories on the label do not match its macros. Check the package.
          </Text>
        )}
      </Card>

      <View style={styles.field}>
        <Label>Amount</Label>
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
              <Chip
                key={s.label}
                label={`${s.label} · ${s.grams} ${unit}`}
                selected={grams === s.grams}
                onPress={() => setAmount(String(s.grams))}
              />
            ))}
          </View>
        )}
      </View>

      <View style={styles.field}>
        <Label>Meal</Label>
        <MealPicker value={meal} onChange={setMeal} />
      </View>

      <Card>
        <Text variant="heading">
          In {valid ? grams : 0} {unit}
        </Text>
        <MacroRow macros={macrosForAmount(food.per100, grams)} />
      </Card>

      <Button label={`Add to ${MEAL_LABELS[meal]}${date === dayKey() ? '' : ` · ${dayLabel(date)}`}`} onPress={add} disabled={!valid} />
      {added && (
        <Text variant="caption" color="textMuted" style={styles.centered}>
          {added}
        </Text>
      )}

      {food.kind === 'custom' && <Button label="Delete this food" variant="danger" onPress={confirmDelete} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  spinner: { flex: 1 },
  head: { gap: spacing.xs },
  centered: { textAlign: 'center' },
  field: { gap: spacing.xs },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
});
