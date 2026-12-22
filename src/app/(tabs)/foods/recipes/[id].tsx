import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Button, Screen, spacing, Text } from 'oev-design-system/native';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { Label } from '@/components/label';
import { MacroRow } from '@/components/macro-row';
import { loadRecipeTotals, type LoadedRecipe } from '@/features/diet/foods';
import { deleteRecipe } from '@/features/recipes/repo';

/** Recipe page: per-serving macros, ingredients, Log (opens the shared food page), Edit and Delete. */
export default function RecipeScreen() {
  // meal/date arrive when opened from Today's "+ Add"; they're passed on to the food page.
  const { id, meal, date } = useLocalSearchParams<{ id: string; meal?: string; date?: string }>();
  const db = useSQLiteContext();
  const [data, setData] = useState<LoadedRecipe | null>(null);

  // Reload on focus so changes made in the editor show up.
  useFocusEffect(
    useCallback(() => {
      loadRecipeTotals(db, Number(id)).then(setData);
    }, [db, id]),
  );

  if (!data) return <Screen>{null}</Screen>;
  const { name, totals, items, servings } = data;

  const confirmDelete = () =>
    Alert.alert('Delete recipe?', name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteRecipe(Number(id)).then(() => router.back()),
      },
    ]);

  return (
    <Screen scroll style={styles.content}>
      <Stack.Screen options={{ title: name }} />
      <Card>
        <Text variant="caption" color="textMuted">
          Per serving ({totals.servingGrams} g)
        </Text>
        <MacroRow macros={totals.perServing} />
      </Card>
      <Card>
        <Text variant="caption" color="textMuted">
          Whole recipe ({servings} {servings === 1 ? 'serving' : 'servings'})
        </Text>
        <MacroRow macros={totals.total} />
      </Card>
      <View style={styles.items}>
        <Label>Ingredients</Label>
        {items.map((i) => (
          <View key={i.foodKey} style={styles.itemRow}>
            <Text numberOfLines={1} style={styles.itemName} color={i.per100 ? 'text' : 'textMuted'}>
              {i.name}
            </Text>
            <Text color="textMuted">{i.grams} g</Text>
          </View>
        ))}
      </View>
      {totals.missing > 0 && (
        <Text variant="caption" color="textMuted">
          {totals.missing} ingredient(s) are no longer in the food list and count as 0.
        </Text>
      )}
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
      <Button label="Delete recipe" variant="danger" onPress={confirmDelete} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  items: { gap: spacing.sm },
  itemRow: { flexDirection: 'row', gap: spacing.sm },
  itemName: { flex: 1 },
});
