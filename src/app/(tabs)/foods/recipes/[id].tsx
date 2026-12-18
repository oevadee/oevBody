import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet } from 'react-native';

import { MacroRow } from '@/components/macro-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { loadRecipeTotals } from '@/features/diet/foods';
import type { RecipeTotals } from '@/features/recipes/macros';
import { deleteRecipe } from '@/features/recipes/repo';
import { useTheme } from '@/hooks/use-theme';

/** Recipe page: per-serving macros, Log (opens the shared food page) and Delete. */
export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const theme = useTheme();
  const [data, setData] = useState<{ name: string; totals: RecipeTotals } | null>(null);

  useEffect(() => {
    loadRecipeTotals(db, Number(id)).then(setData);
  }, [db, id]);

  if (!data) return <ThemedView style={styles.container} />;
  const { name, totals } = data;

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
            Whole recipe
          </ThemedText>
          <MacroRow macros={totals.total} />
        </ThemedView>
        {totals.missing > 0 && (
          <ThemedText type="small" themeColor="textSecondary">
            {totals.missing} ingredient(s) are no longer in the food list and count as 0.
          </ThemedText>
        )}
        <Pressable
          onPress={() => router.push(`/foods/${encodeURIComponent(`recipe:${id}`)}`)}
          style={[styles.button, { backgroundColor: theme.backgroundSelected }]}>
          <ThemedText type="smallBold">Log this recipe</ThemedText>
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
  button: { borderRadius: 12, padding: Spacing.three, alignItems: 'center' },
});
