import { desc } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router } from 'expo-router';
import { EmptyState, spacing, useTheme } from 'oev-design-system/native';
import { FlatList, StyleSheet, View } from 'react-native';

import { ListRow } from '@/components/list-row';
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
          <EmptyState
            title="No recipes yet"
            body="Combine foods into a dish you eat often."
            action={{ label: 'Create a recipe', onPress: () => router.navigate('/recipe-edit') }}
          />
        }
        renderItem={({ item }) => (
          <ListRow
            title={item.name}
            subtitle={`${item.servings} ${item.servings === 1 ? 'serving' : 'servings'} · ${item.totalGrams} g`}
            onPress={() => router.push({ pathname: '/foods/recipes/[id]' as never, params: { id: item.id } })}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { flexGrow: 1, padding: spacing.md, paddingBottom: BottomTabInset + spacing.md },
});
