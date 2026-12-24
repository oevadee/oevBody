import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Button, EmptyState, Screen, spacing, Text, useTheme } from 'oev-design-system/native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { MacroRow } from '@/components/macro-row';
import { loadRecipeTotals, type LoadedRecipe } from '@/features/diet/foods';
import { deleteRecipe } from '@/features/recipes/repo';
import { alertFailed } from '@/lib/alert-failed';

/** Recipe page: per-serving macros, ingredients, Log (opens the shared food page), Edit and Delete. */
export default function RecipeScreen() {
  // meal/date arrive when opened from Today's "+ Add"; they're passed on to the food page.
  const { id, meal, date } = useLocalSearchParams<{ id: string; meal?: string; date?: string }>();
  const db = useSQLiteContext();
  const [data, setData] = useState<LoadedRecipe | null | undefined | 'failed'>(undefined);
  const { colors } = useTheme();

  // Reload on focus so changes made in the editor show up.
  const load = useCallback(() => {
    loadRecipeTotals(db, Number(id)).then(setData, (e) => {
      console.warn('Recipe did not load', e);
      setData('failed');
    });
  }, [db, id]);
  useFocusEffect(load);

  if (data === undefined) {
    return (
      <Screen>
        <ActivityIndicator color={colors.textMuted} accessibilityLabel="Loading" style={styles.spinner} />
      </Screen>
    );
  }
  if (data === 'failed') {
    return (
      <Screen>
        <EmptyState
          title="This recipe did not load"
          body="Try again. If that does not help, close oevBody and open it again."
          action={{ label: 'Try again', onPress: load }}
        />
      </Screen>
    );
  }
  if (data === null) {
    return (
      <Screen>
        <EmptyState
          title="This recipe is gone"
          body="It was deleted from your recipes."
          action={{ label: 'See your recipes', onPress: () => router.navigate('/foods/recipes' as never) }}
        />
      </Screen>
    );
  }
  const { name, totals, items, servings, totalGrams } = data;

  const confirmDelete = () =>
    Alert.alert(`Delete ${name}?`, 'Meals you already logged keep their numbers.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => 
          deleteRecipe(Number(id)).then(
            () => router.back(),
            (e) => alertFailed('Couldn’t delete this recipe', e),
          ),
      },
    ]);

  return (
    <Screen scroll style={styles.content}>
      <View style={styles.head}>
        <Text variant="title" style={styles.centered}>
          {name}
        </Text>
        <Text variant="caption" color="textMuted" style={styles.centered}>
          {servings} {servings === 1 ? 'serving' : 'servings'} · {totalGrams} g
        </Text>
      </View>
      <Card>
        <Text variant="heading">Per serving</Text>
        <Text variant="caption" color="textMuted">
          {totals.servingGrams} g
        </Text>
        <MacroRow macros={totals.perServing} />
      </Card>
      <Card>
        <Text variant="heading">Whole recipe</Text>
        <MacroRow macros={totals.total} />
      </Card>
      <Card>
        <Text variant="heading">Ingredients</Text>
        {items.map((i, index) => (
          <View key={i.foodKey} style={[styles.itemRow, index > 0 && [styles.divided, { borderTopColor: colors.line }]]}>
            <Text numberOfLines={1} style={styles.itemName} color={i.per100 ? 'text' : 'textMuted'}>
              {i.name}
            </Text>
            <Text color="textMuted">{i.grams} g</Text>
          </View>
        ))}
        {totals.missing > 0 && (
          <Text variant="caption" color="textMuted">
            {totals.missing === 1
              ? '1 ingredient is no longer in the food list and counts as 0.'
              : `${totals.missing} ingredients are no longer in the food list and count as 0.`}
          </Text>
        )}
      </Card>
      <Button
        label="Log this recipe"
        onPress={() =>
          router.push({
            pathname: '/foods/[key]',
            params: { key: `recipe:${id}`, ...(meal ? { meal } : {}), ...(date ? { date } : {}) },
          })
        }
      />
      <Button label="Edit recipe" variant="secondary" onPress={() => router.push({ pathname: '/recipe-edit', params: { id } })} />
      <Button label="Delete this recipe" variant="danger" onPress={confirmDelete} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  spinner: { flex: 1 },
  head: { gap: spacing.xs },
  centered: { textAlign: 'center' },
  itemRow: { flexDirection: 'row', gap: spacing.sm },
  divided: { paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  itemName: { flex: 1 },
});
