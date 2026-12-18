import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { MacroRow } from '@/components/macro-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { loadRecipeTotals, resolveFood, searchLoggable, type FoodHit } from '@/features/diet/foods';
import { addItem, EMPTY_RECIPE_FORM, formToDraft, formTotals, rawWeight, type EditorForm } from '@/features/recipes/editor';
import { ingredientGrams } from '@/features/recipes/macros';
import { saveRecipe, validateRecipe } from '@/features/recipes/repo';
import { useTheme } from '@/hooks/use-theme';

/** Modal: create a recipe, or edit one when opened with ?id=. */
export default function RecipeEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const recipeId = id ? Number(id) : undefined;
  const db = useSQLiteContext();
  const theme = useTheme();
  const [form, setForm] = useState<EditorForm>(EMPTY_RECIPE_FORM);
  const [errors, setErrors] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<FoodHit[]>([]);

  useEffect(() => {
    if (recipeId == null) return;
    loadRecipeTotals(db, recipeId).then((r) => {
      if (!r) return;
      // Leave the field empty when the weight is just the ingredients' sum, so it keeps following edits.
      const weightMatches = r.totalGrams === ingredientGrams(r.items);
      setForm({
        name: r.name,
        servings: String(r.servings),
        totalGrams: weightMatches ? '' : String(r.totalGrams),
        items: r.items.map((i) => ({ foodKey: i.foodKey, name: i.name, per100: i.per100, grams: String(i.grams) })),
      });
    });
  }, [db, recipeId]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      if (!query.trim()) return setHits([]);
      searchLoggable(db, query, { includeRecipes: false }).then((rows) => {
        if (!cancelled) setHits(rows.slice(0, 8));
      });
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [db, query]);

  const pick = async (hit: FoodHit) => {
    const food = await resolveFood(db, hit.key);
    if (!food) return;
    setForm((f) => addItem(f, { foodKey: food.key, name: food.name, per100: food.per100 }));
    setQuery('');
  };

  const setItemGrams = (index: number, grams: string) =>
    setForm((f) => ({ ...f, items: f.items.map((i, n) => (n === index ? { ...i, grams } : i)) }));
  const removeItem = (index: number) => setForm((f) => ({ ...f, items: f.items.filter((_, n) => n !== index) }));

  const save = async () => {
    const draft = formToDraft(form);
    const problems = validateRecipe(draft);
    setErrors(problems);
    if (problems.length) return;
    const savedId = await saveRecipe(draft, recipeId);
    router.back();
    if (recipeId == null) router.push({ pathname: '/foods/recipes/[id]' as never, params: { id: savedId } });
  };

  const totals = formTotals(form);
  const inputStyle = [styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }];

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: recipeId == null ? 'New recipe' : 'Edit recipe' }} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <Field label="Name">
          <TextInput value={form.name} onChangeText={(name) => setForm((f) => ({ ...f, name }))} accessibilityLabel="Name" style={inputStyle} />
        </Field>

        <ThemedText type="smallBold">Ingredients</ThemedText>
        {form.items.map((item, index) => (
          <View key={item.foodKey} style={styles.itemRow}>
            <View style={styles.itemName}>
              <ThemedText numberOfLines={1}>{item.name}</ThemedText>
              {!item.per100 && (
                <ThemedText type="small" themeColor="textSecondary">
                  Not in the food list any more; counts as 0
                </ThemedText>
              )}
            </View>
            <TextInput
              value={item.grams}
              onChangeText={(g) => setItemGrams(index, g)}
              keyboardType="decimal-pad"
              selectTextOnFocus
              accessibilityLabel={`Grams of ${item.name}`}
              style={[inputStyle, styles.gramsInput]}
            />
            <ThemedText>g</ThemedText>
            <Pressable onPress={() => removeItem(index)} hitSlop={8} accessibilityLabel={`Remove ${item.name}`}>
              <ThemedText themeColor="textSecondary">✕</ThemedText>
            </Pressable>
          </View>
        ))}
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Add ingredient, e.g. płatki owsiane"
          placeholderTextColor={theme.textSecondary}
          autoCorrect={false}
          clearButtonMode="while-editing"
          style={inputStyle}
        />
        {hits.map((hit) => (
          <Pressable key={hit.key} onPress={() => pick(hit)} style={styles.hit}>
            <ThemedText numberOfLines={1}>{hit.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              {hit.subtitle}
            </ThemedText>
          </Pressable>
        ))}

        <View style={styles.pair}>
          <Field label="Servings" style={styles.flex}>
            <TextInput
              value={form.servings}
              onChangeText={(servings) => setForm((f) => ({ ...f, servings }))}
              keyboardType="decimal-pad"
              selectTextOnFocus
              accessibilityLabel="Servings"
              style={inputStyle}
            />
          </Field>
          <Field label="Finished weight (g)" style={styles.flex}>
            <TextInput
              value={form.totalGrams}
              onChangeText={(totalGrams) => setForm((f) => ({ ...f, totalGrams }))}
              placeholder={String(rawWeight(form))}
              placeholderTextColor={theme.textSecondary}
              keyboardType="decimal-pad"
              accessibilityLabel="Finished weight in grams"
              style={inputStyle}
            />
          </Field>
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          Weigh the cooked dish if it loses or gains water; leave empty to use the ingredients’ weight.
        </ThemedText>

        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="small" themeColor="textSecondary">
            Per serving ({totals.servingGrams} g)
          </ThemedText>
          <MacroRow macros={totals.perServing} />
        </ThemedView>

        {errors.map((e) => (
          <ThemedText key={e} type="small" style={styles.error}>
            {e}
          </ThemedText>
        ))}

        <Pressable onPress={save} accessibilityRole="button" style={[styles.button, { backgroundColor: theme.text }]}>
          <ThemedText type="smallBold" style={{ color: theme.background }}>
            Save recipe
          </ThemedText>
        </Pressable>
      </ScrollView>
    </ThemedView>
  );
}

function Field({ label, children, style }: { label: string; children: ReactNode; style?: object }) {
  return (
    <View style={[styles.field, style]}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three },
  field: { gap: Spacing.one },
  flex: { flex: 1 },
  pair: { flexDirection: 'row', gap: Spacing.three },
  input: { borderRadius: 12, paddingHorizontal: Spacing.three, paddingVertical: 12, fontSize: 17 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  itemName: { flex: 1 },
  gramsInput: { width: 80, textAlign: 'right' },
  hit: { paddingVertical: Spacing.one },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  error: { color: '#D93025' },
  button: { borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
});
