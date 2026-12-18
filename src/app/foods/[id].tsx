import { Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { MacroRow } from '@/components/macro-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { macrosForAmount } from '@/features/food/macros';
import { getFood, getServings, type CatalogFood, type Serving } from '@/features/food/search';
import { useTheme } from '@/hooks/use-theme';

export default function FoodDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const theme = useTheme();
  const [food, setFood] = useState<CatalogFood | null>(null);
  const [servings, setServings] = useState<Serving[]>([]);
  const [amount, setAmount] = useState('100');

  useEffect(() => {
    const foodId = Number(id);
    Promise.all([getFood(db, foodId), getServings(db, foodId)]).then(([f, s]) => {
      setFood(f);
      setServings(s);
      if (s[0]) setAmount(String(s[0].grams));
    });
  }, [db, id]);

  if (!food) return <ThemedView style={styles.container} />;

  const unit = food.basis;
  const grams = Number(amount.replace(',', '.'));

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: food.name }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <View>
          <ThemedText type="smallBold">{food.name}</ThemedText>
          {food.brand ? (
            <ThemedText type="small" themeColor="textSecondary">
              {food.brand}
            </ThemedText>
          ) : null}
        </View>

        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="small" themeColor="textSecondary">
            Per 100 {unit}
          </ThemedText>
          <MacroRow macros={food} />
        </ThemedView>

        <View style={styles.amountRow}>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            selectTextOnFocus
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />
          <ThemedText>{unit}</ThemedText>
        </View>

        {servings.length > 0 && (
          <View style={styles.chips}>
            {servings.map((s) => (
              <Pressable
                key={s.id}
                onPress={() => setAmount(String(s.grams))}
                style={[styles.chip, { backgroundColor: theme.backgroundSelected }]}>
                <ThemedText type="small">
                  {s.label} ({s.grams} {unit})
                </ThemedText>
              </Pressable>
            ))}
          </View>
        )}

        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="small" themeColor="textSecondary">
            For {Number.isFinite(grams) ? grams : 0} {unit}
          </ThemedText>
          <MacroRow macros={macrosForAmount(food, grams)} />
        </ThemedView>

        {food.qualityFlags.includes('approximate') && (
          <ThemedText type="small" themeColor="textSecondary">
            Sample entry with approximate values, for development only.
          </ThemedText>
        )}
        {food.qualityFlags.includes('kcal_mismatch') && (
          <ThemedText type="small" themeColor="textSecondary">
            The label’s calories don’t match its macros; double-check the package.
          </ThemedText>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  input: { flex: 1, borderRadius: 12, paddingHorizontal: Spacing.three, paddingVertical: 12, fontSize: 17 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { borderRadius: 999, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
});
