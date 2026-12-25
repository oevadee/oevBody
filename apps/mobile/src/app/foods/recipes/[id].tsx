import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Button, Card, EmptyState, Loading, Row, Rows, Screen, spacing, Text } from 'oev-design-system/native';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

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
        <Loading />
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
      <Card title="Per serving">
        <Text variant="caption" color="textMuted">
          {totals.servingGrams} g
        </Text>
        <MacroRow macros={totals.perServing} />
      </Card>
      <Card title="Whole recipe">
        <MacroRow macros={totals.total} />
      </Card>
      <Card title="Ingredients">
        <Rows>
          {items.map((i) => (
            <Row key={i.foodKey} title={i.name} lines={[!i.per100 && 'Not in the food list any more, so it counts as 0']}>
              <Text color="textMuted">{i.grams} g</Text>
            </Row>
          ))}
        </Rows>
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
  head: { gap: spacing.xs },
  centered: { textAlign: 'center' },
});
