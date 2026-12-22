import { Link, useLocalSearchParams, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { minTouch, spacing, Text, useTheme } from 'oev-design-system/native';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { Input } from '@/components/input';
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
  const [results, setResults] = useState<FoodHit[]>([]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      searchLoggable(db, query).then((rows) => {
        if (!cancelled) setResults(rows);
      });
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [db, query]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        data={results}
        keyExtractor={(item) => item.key}
        ListHeaderComponent={
          <>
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
          </>
        }
        ListEmptyComponent={
          query.trim() ? (
            <Text variant="caption" color="textMuted">
              No foods match “{query.trim()}”. Add it with New food.
            </Text>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Link href={hrefFor(item, passOn)} asChild>
            <Pressable style={styles.row}>
              <Text numberOfLines={1}>{item.name}</Text>
              <Text variant="caption" color="textMuted" numberOfLines={1}>
                {item.subtitle}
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
