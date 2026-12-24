import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { EmptyState, IconButton, minTouch, spacing, Text, useTheme } from 'oev-design-system/native';
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { Input } from '@/components/input';
import { ListRow } from '@/components/list-row';
import { BottomTabInset } from '@/constants/layout';
import { parseFoodKey } from '@/features/diet/food-ref';
import { searchLoggable, type FoodHit } from '@/features/diet/foods';
import { MEAL_LABELS, isMeal } from '@/features/diet/meals';

/** Where a hit opens. Recipes have their own detail screen; everything else the food page. */
function hrefFor(hit: FoodHit, params: { meal?: string; date?: string }): Href {
  const ref = parseFoodKey(hit.key);
  if (ref?.kind === 'recipe') return { pathname: '/foods/recipes/[id]' as never, params: { id: ref.id, ...params } };
  return { pathname: '/foods/[key]', params: { key: hit.key, ...params } };
}

export default function FoodSearchScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  // Set when opened from Today's "+ Add" for a meal; passed on to the food page.
  const { meal, date } = useLocalSearchParams<{ meal?: string; date?: string }>();
  const passOn = { ...(meal ? { meal } : {}), ...(date ? { date } : {}) };
  const [query, setQuery] = useState('');
  // The answer to the last search that finished; `hits` is null when it failed.
  const [found, setFound] = useState<{ query: string; hits: FoodHit[] | null }>({ query: '', hits: [] });
  const [attempt, setAttempt] = useState(0);
  const isCurrent = found.query === query;

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      searchLoggable(db, query)
        .catch((e) => {
          console.warn('Food search failed', e);
          return null;
        })
        .then((hits) => {
          if (!cancelled) setFound({ query, hits });
        });
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [db, query, attempt]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        data={found.hits ?? []}
        keyExtractor={(item) => item.key}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Text variant="title" style={styles.title}>
                Foods
              </Text>
              <IconButton icon="book" label="Your recipes" size={minTouch} onPress={() => router.navigate('/foods/recipes' as never)} />
              <IconButton icon="plus" label="Add your own food" size={minTouch} onPress={() => router.navigate('/food-new')} />
            </View>
            {isMeal(meal) && (
              <Text variant="caption" color="textMuted">
                Adding to {MEAL_LABELS[meal]}
              </Text>
            )}
            <Input
              value={query}
              onChangeText={setQuery}
              placeholder="Search foods, e.g. twaróg"
              autoCorrect={false}
              autoFocus={isMeal(meal)}
              clearButtonMode="while-editing"
            />
          </View>
        }
        ListEmptyComponent={
          !isCurrent ? undefined : found.hits === null ? (
            <EmptyState
              title="Search did not work"
              body="Try again. If that does not help, close oevBody and open it again."
              action={{ label: 'Try again', onPress: () => setAttempt((n) => n + 1) }}
            />
          ) : query.trim() ? (
            <EmptyState
              title={`No foods match “${query.trim()}”`}
              body="Add it yourself with the numbers from its label."
              action={{ label: 'Add a food', onPress: () => router.navigate('/food-new') }}
            />
          ) : undefined
        }
        renderItem={({ item }) => (
          <ListRow title={item.name} subtitle={item.subtitle} onPress={() => router.push(hrefFor(item, passOn))} />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { padding: spacing.md, paddingBottom: BottomTabInset + spacing.md },
  header: { gap: spacing.md, paddingBottom: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1 },
});
