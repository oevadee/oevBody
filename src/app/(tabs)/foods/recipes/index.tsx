import { desc } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Link } from 'expo-router';
import { EmptyState, minTouch, spacing, Text, useTheme } from 'oev-design-system/native';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { BottomTabInset } from '@/constants/layout';
import { userDb } from '@/db/user/client';
import { recipe } from '@/db/user/schema';

/** All saved recipes, newest first. */
export default function RecipeListScreen() {
  const { data } = useLiveQuery(userDb.select().from(recipe).orderBy(desc(recipe.createdAt)));
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.list}
        data={data ?? []}
        keyExtractor={(r) => String(r.id)}
        ListEmptyComponent={
          <EmptyState title="No recipes yet" body="Tap New to combine foods into a dish you eat often." />
        }
        renderItem={({ item }) => (
          <Link href={{ pathname: '/foods/recipes/[id]' as never, params: { id: item.id } }} asChild>
            <Pressable style={styles.row}>
              <Text numberOfLines={1}>{item.name}</Text>
              <Text variant="caption" color="textMuted">
                {item.servings} {item.servings === 1 ? 'serving' : 'servings'} · {item.totalGrams} g
              </Text>
            </Pressable>
          </Link>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { padding: spacing.md, gap: spacing.sm, paddingBottom: BottomTabInset + spacing.md },
  row: { minHeight: minTouch, justifyContent: 'center', paddingVertical: spacing.sm },
});
