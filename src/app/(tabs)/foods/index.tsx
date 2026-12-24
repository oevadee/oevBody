import { router, useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Button, EmptyState, radius, Screen, spacing, Text, useTheme } from 'oev-design-system/native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { Input } from '@/components/input';
import { ListRow } from '@/components/list-row';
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
  // The answer to the last search that finished, null before the first; `hits` is null when it failed.
  const [found, setFound] = useState<{ query: string; hits: FoodHit[] | null } | null>(null);
  const isCurrent = found?.query === query;

  // Also on coming back, as a food may have been added or deleted meanwhile.
  const search = useCallback(() => {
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
  }, [db, query]);
  useFocusEffect(search);

  return (
    <Screen padded={false} edges={[]}>
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        data={found?.hits ?? []}
        keyExtractor={(item) => item.key}
        ListHeaderComponent={
          <View style={styles.header}>
            {isMeal(meal) && (
              <Text variant="caption" color="textMuted">
                Adding to {MEAL_LABELS[meal]}
              </Text>
            )}
            <Input
              value={query}
              onChangeText={setQuery}
              accessibilityLabel="Search foods"
              placeholder="Search foods, such as twaróg"
              returnKeyType="search"
              autoCorrect={false}
              autoFocus={isMeal(meal)}
              clearButtonMode="while-editing"
              style={styles.search}
            />
            <Button label="Your recipes" icon="book" variant="secondary" onPress={() => router.navigate('/foods/recipes')} />
          </View>
        }
        ListEmptyComponent={
          !found ? (
            <ActivityIndicator color={colors.textMuted} accessibilityLabel="Loading your foods" style={styles.spinner} />
          ) : !isCurrent ? undefined : found.hits === null ? (
            <EmptyState
              title="Search did not work"
              body="Try again. If that does not help, close oevBody and open it again."
              action={{ label: 'Try again', onPress: () => void search() }}
            />
          ) : query.trim() ? (
            <EmptyState
              title={`No foods match “${query.trim()}”`}
              body="Add it yourself with the numbers from its label."
              action={{ label: 'Add a food', onPress: () => router.navigate('/food-new') }}
            />
          ) : (
            <EmptyState
              title="Search for a food"
              body="Type its name above, or add your own from its label."
              action={{ label: 'Add a food', onPress: () => router.navigate('/food-new') }}
            />
          )
        }
        renderItem={({ item, index }) => (
          <ListRow title={item.name} subtitle={item.subtitle} isFirst={index === 0} onPress={() => router.push(hrefFor(item, passOn))} />
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 1, padding: spacing.md },
  spinner: { flexGrow: 1 },
  search: { borderRadius: radius.full },
  header: { gap: spacing.md, paddingBottom: spacing.sm },
});
