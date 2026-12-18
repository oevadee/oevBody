import { desc } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Link } from 'expo-router';
import { FlatList, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { userDb } from '@/db/user/client';
import { recipe } from '@/db/user/schema';

/** All saved recipes, newest first. */
export default function RecipeListScreen() {
  const { data } = useLiveQuery(userDb.select().from(recipe).orderBy(desc(recipe.createdAt)));

  return (
    <ThemedView style={styles.container}>
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.list}
        data={data ?? []}
        keyExtractor={(r) => String(r.id)}
        ListEmptyComponent={
          <ThemedText type="small" themeColor="textSecondary">
            No recipes yet. Tap New to combine foods into a dish you eat often.
          </ThemedText>
        }
        renderItem={({ item }) => (
          <Link href={{ pathname: '/foods/recipes/[id]' as never, params: { id: item.id } }} asChild>
            <Pressable style={styles.row}>
              <ThemedText numberOfLines={1}>{item.name}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {item.servings} {item.servings === 1 ? 'serving' : 'servings'} · {item.totalGrams} g
              </ThemedText>
            </Pressable>
          </Link>
        )}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { padding: Spacing.three, gap: Spacing.two, paddingBottom: BottomTabInset + Spacing.three },
  row: { paddingVertical: Spacing.two },
});
