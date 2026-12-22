import { Link, useLocalSearchParams, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from 'oev-design-system';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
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
    <ThemedView style={styles.container}>
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        data={results}
        keyExtractor={(item) => item.key}
        ListHeaderComponent={
          <>
            {isMeal(meal) && (
              <ThemedText type="small" themeColor="textMuted">
                Adding to {MEAL_LABELS[meal]}
              </ThemedText>
            )}
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search foods, e.g. twaróg"
              placeholderTextColor={colors.textMuted}
              autoCorrect={false}
              autoFocus={isMeal(meal)}
              clearButtonMode="while-editing"
              style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1 }]}
            />
          </>
        }
        ListEmptyComponent={
          query.trim() ? (
            <ThemedText type="small" themeColor="textMuted">
              No foods match “{query.trim()}”. Add it with New food.
            </ThemedText>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Link href={hrefFor(item, passOn)} asChild>
            <Pressable style={styles.row}>
              <ThemedText numberOfLines={1}>{item.name}</ThemedText>
              <ThemedText type="small" themeColor="textMuted" numberOfLines={1}>
                {item.subtitle}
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
  input: { borderRadius: 12, paddingHorizontal: Spacing.three, paddingVertical: 12, fontSize: 17 },
  row: { paddingVertical: Spacing.two },
});
