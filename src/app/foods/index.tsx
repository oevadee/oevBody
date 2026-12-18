import { Link } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { searchFoods, type CatalogFood } from '@/features/food/search';
import { useTheme } from '@/hooks/use-theme';

export default function FoodSearchScreen() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CatalogFood[]>([]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      searchFoods(db, query).then((rows) => {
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
        keyExtractor={(item) => String(item.id)}
        ListHeaderComponent={
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search foods, e.g. twaróg"
            placeholderTextColor={theme.textSecondary}
            autoCorrect={false}
            clearButtonMode="while-editing"
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />
        }
        ListEmptyComponent={
          query.trim() ? (
            <ThemedText type="small" themeColor="textSecondary">
              No foods match “{query.trim()}”.
            </ThemedText>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Link href={`/foods/${item.id}`} asChild>
            <Pressable style={styles.row}>
              <ThemedText numberOfLines={1}>{item.name}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {[item.brand, `${item.kcal} kcal / 100 ${item.basis}`].filter(Boolean).join(' · ')}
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
