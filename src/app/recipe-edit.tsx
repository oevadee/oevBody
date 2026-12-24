import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Button, IconButton, minTouch, Screen, spacing, Text } from 'oev-design-system/native';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { Input } from '@/components/input';
import { Label } from '@/components/label';
import { ListRow } from '@/components/list-row';
import { MacroRow } from '@/components/macro-row';
import { loadRecipeTotals, resolveFood, searchLoggable, type FoodHit } from '@/features/diet/foods';
import { addItem, EMPTY_RECIPE_FORM, formToDraft, formTotals, rawWeight, type EditorForm } from '@/features/recipes/editor';
import { validateRecipe } from '@/features/recipes/draft';
import { ingredientGrams } from '@/features/recipes/macros';
import { saveRecipe } from '@/features/recipes/repo';
import { useConfirmDiscard } from '@/hooks/use-confirm-discard';

/** Modal: create a recipe, or edit one when opened with ?id=. */
export default function RecipeEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const recipeId = id ? Number(id) : undefined;
  const db = useSQLiteContext();
  const [form, setForm] = useState<EditorForm>(EMPTY_RECIPE_FORM);
  const [saved, setSaved] = useState<EditorForm>(EMPTY_RECIPE_FORM);
  const leave = useConfirmDiscard(JSON.stringify(form) !== JSON.stringify(saved));
  const [errors, setErrors] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<FoodHit[]>([]);

  useEffect(() => {
    if (recipeId == null) return;
    loadRecipeTotals(db, recipeId).then((r) => {
      if (!r) return;
      // Leave the field empty when the weight is just the ingredients' sum, so it keeps following edits.
      const weightMatches = r.totalGrams === ingredientGrams(r.items);
      const stored = {
        name: r.name,
        servings: String(r.servings),
        totalGrams: weightMatches ? '' : String(r.totalGrams),
        items: r.items.map((i) => ({ foodKey: i.foodKey, name: i.name, per100: i.per100, grams: String(i.grams) })),
      };
      setForm(stored);
      setSaved(stored);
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
    leave(() => {
      router.back();
      if (recipeId == null) router.push({ pathname: '/foods/recipes/[id]' as never, params: { id: savedId } });
    });
  };

  const totals = formTotals(form);

  return (
    <Screen scroll style={styles.content}>
      <Stack.Screen options={{ title: recipeId == null ? 'New recipe' : 'Edit recipe' }} />
      <Field label="Name">
        <Input value={form.name} onChangeText={(name) => setForm((f) => ({ ...f, name }))} accessibilityLabel="Name" />
      </Field>

      <Label>Ingredients</Label>
      {form.items.map((item, index) => (
        <View key={item.foodKey} style={styles.itemRow}>
          <View style={styles.itemName}>
            <Text numberOfLines={1}>{item.name}</Text>
            {!item.per100 && (
              <Text variant="caption" color="textMuted">
                Not in the food list any more; counts as 0
              </Text>
            )}
          </View>
          <Input
            value={item.grams}
            onChangeText={(g) => setItemGrams(index, g)}
            keyboardType="decimal-pad"
            selectTextOnFocus
            accessibilityLabel={`Grams of ${item.name}`}
            style={styles.gramsInput}
          />
          <Text>g</Text>
          <IconButton icon="xmark" label={`Remove ${item.name}`} size={minTouch} onPress={() => removeItem(index)} />
        </View>
      ))}
      <Input
        value={query}
        onChangeText={setQuery}
        placeholder="Add ingredient, e.g. płatki owsiane"
        autoCorrect={false}
        clearButtonMode="while-editing"
      />
      {hits.map((hit) => (
        <ListRow key={hit.key} title={hit.name} subtitle={hit.subtitle} onPress={() => pick(hit)} />
      ))}

      <View style={styles.pair}>
        <Field label="Servings" style={styles.flex}>
          <Input
            value={form.servings}
            onChangeText={(servings) => setForm((f) => ({ ...f, servings }))}
            keyboardType="decimal-pad"
            selectTextOnFocus
            accessibilityLabel="Servings"
          />
        </Field>
        <Field label="Finished weight (g)" style={styles.flex}>
          <Input
            value={form.totalGrams}
            onChangeText={(totalGrams) => setForm((f) => ({ ...f, totalGrams }))}
            placeholder={String(rawWeight(form))}
            keyboardType="decimal-pad"
            accessibilityLabel="Finished weight in grams"
          />
        </Field>
      </View>
      <Text variant="caption" color="textMuted">
        Weigh the cooked dish if it loses or gains water; leave empty to use the ingredients’ weight.
      </Text>

      <Card>
        <Text variant="caption" color="textMuted">
          Per serving ({totals.servingGrams} g)
        </Text>
        <MacroRow macros={totals.perServing} />
      </Card>

      {errors.map((e) => (
        <Text variant="caption" key={e} color="danger">
          {e}
        </Text>
      ))}

      <Button label="Save recipe" onPress={save} />
    </Screen>
  );
}

function Field({ label, children, style }: { label: string; children: ReactNode; style?: object }) {
  return (
    <View style={[styles.field, style]}>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  field: { gap: spacing.xs },
  flex: { flex: 1 },
  pair: { flexDirection: 'row', gap: spacing.md },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  itemName: { flex: 1 },
  gramsInput: { width: 80, textAlign: 'right' },
});
