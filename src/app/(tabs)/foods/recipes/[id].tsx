import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { MacroRow } from '@/components/macro-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { loadRecipeTotals, type LoadedRecipe } from '@/features/diet/foods';
import { deleteRecipe } from '@/features/recipes/repo';
import { useTheme } from '@/hooks/use-theme';

/** Recipe page: per-serving macros, ingredients, Log (opens the shared food page), Edit and Delete. */
export default function RecipeScreen() {
  // meal/date arrive when opened from Today's "+ Add"; they're passed on to the food page.
  const { id, meal, date } = useLocalSearchParams<{ id: string; meal?: string; date?: string }>();
  const db = useSQLiteContext();
  const theme = useTheme();
  const [data, setData] = useState<LoadedRecipe | null>(null);

  // Reload on focus so changes made in the editor show up.
  useFocusEffect(
    useCallback(() => {
      loadRecipeTotals(db, Number(id)).then(setData);
    }, [db, id]),
  );

  if (!data) return <ThemedView style={styles.container} />;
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
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: name }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="small" themeColor="textSecondary">
            Per serving ({totals.servingGrams} g)
          </ThemedText>
          <MacroRow macros={totals.perServing} />
        </ThemedView>
        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="small" themeColor="textSecondary">
            Whole recipe ({servings} {servings === 1 ? 'serving' : 'servings'})
          </ThemedText>
          <MacroRow macros={totals.total} />
        </ThemedView>
        <View style={styles.items}>
          <ThemedText type="smallBold">Ingredients</ThemedText>
          {items.map((i) => (
            <View key={i.foodKey} style={styles.itemRow}>
              <ThemedText numberOfLines={1} style={styles.itemName} themeColor={i.per100 ? 'text' : 'textSecondary'}>
                {i.name}
              </ThemedText>
              <ThemedText themeColor="textSecondary">{i.grams} g</ThemedText>
            </View>
          ))}
        </View>
        {totals.missing > 0 && (
          <ThemedText type="small" themeColor="textSecondary">
            {totals.missing} ingredient(s) are no longer in the food list and count as 0.
          </ThemedText>
        )}
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/foods/[key]',
              params: { key: `recipe:${id}`, ...(meal ? { meal } : {}), ...(date ? { date } : {}) },
            })
          }
          style={[styles.button, { backgroundColor: theme.backgroundSelected }]}>
          <ThemedText type="smallBold">Log this recipe</ThemedText>
        </Pressable>
        <Pressable
          onPress={() => router.push({ pathname: '/recipe-edit', params: { id } })}
          style={[styles.button, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">Edit recipe</ThemedText>
        </Pressable>
        <Pressable onPress={confirmDelete} style={styles.button}>
          <ThemedText type="small" themeColor="textSecondary">
            Delete recipe
          </ThemedText>
        </Pressable>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  items: { gap: Spacing.two },
  itemRow: { flexDirection: 'row', gap: Spacing.two },
  itemName: { flex: 1 },
  button: { borderRadius: 12, padding: Spacing.three, alignItems: 'center' },
});
