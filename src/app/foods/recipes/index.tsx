import { desc } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, Stack } from 'expo-router';
import { EmptyState, Screen, spacing, useTheme } from 'oev-design-system/native';
import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet } from 'react-native';

import { ListRow } from '@/components/list-row';
import { userDb } from '@/db/user/client';
import { recipe } from '@/db/user/schema';

/** All saved recipes, newest first. */
export default function RecipeListScreen() {
  const [attempt, setAttempt] = useState(0);
  const { data, error, updatedAt } = useLiveQuery(userDb.select().from(recipe).orderBy(desc(recipe.createdAt)), [attempt]);
  const { colors } = useTheme();

  return (
    <Screen padded={false} edges={[]}>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="plus" onPress={() => router.navigate('/recipe-edit')}>
          New recipe
        </Stack.Toolbar.Button>
      </Stack.Toolbar>
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.list}
        data={data ?? []}
        keyExtractor={(r) => String(r.id)}
        ListEmptyComponent={
          updatedAt ? (
            <EmptyState
              title="No recipes yet"
              body="Combine foods into a dish you eat often."
              action={{ label: 'Create a recipe', onPress: () => router.navigate('/recipe-edit') }}
            />
          ) : error ? (
            <EmptyState
              title="Your recipes did not load"
              body="Try again. If that does not help, close oevBody and open it again."
              action={{ label: 'Try again', onPress: () => setAttempt((n) => n + 1) }}
            />
          ) : (
            <ActivityIndicator color={colors.textMuted} accessibilityLabel="Loading your recipes" style={styles.spinner} />
          )
        }
        renderItem={({ item, index }) => (
          <ListRow
            title={item.name}
            isFirst={index === 0}
            subtitle={`${item.servings} ${item.servings === 1 ? 'serving' : 'servings'} · ${item.totalGrams} g`}
            onPress={() => router.push({ pathname: '/foods/recipes/[id]' as never, params: { id: item.id } })}
          />
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 1, padding: spacing.md },
  spinner: { flex: 1 },
});
