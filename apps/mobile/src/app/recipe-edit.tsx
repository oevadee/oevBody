import { validateRecipe } from '@oevbody/core/recipes/draft';
import { addItem, EMPTY_RECIPE_FORM, formToDraft, formTotals, rawWeight, type EditorForm } from '@oevbody/core/recipes/editor';
import { ingredientGrams } from '@oevbody/core/recipes/macros';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  Card, EmptyState, FooterScreen, IconButton, Loading, minTouch, Row, Rows, Screen, SearchField, spacing, Text,
} from 'oev-design-system/native';
import { useConfirmDiscard } from 'oev-design-system/navigation';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Field } from '@/components/field';
import { Input } from '@/components/input';
import { MacroRow } from '@/components/macro-row';
import { loadRecipeTotals, resolveFood, searchLoggable, type FoodHit } from '@/features/diet/foods';
import { saveRecipe } from '@/features/recipes/repo';
import { alertFailed } from '@/lib/alert-failed';

/** Modal: create a recipe, or edit one when opened with ?id=. */
export default function RecipeEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const recipeId = id ? Number(id) : undefined;
  const db = useSQLiteContext();
  const [state, setState] = useState<'loading' | 'failed' | 'gone' | 'ready'>(recipeId == null ? 'ready' : 'loading');
  const [attempt, setAttempt] = useState(0);
  const [form, setForm] = useState<EditorForm>(EMPTY_RECIPE_FORM);
  const [saved, setSaved] = useState<EditorForm>(EMPTY_RECIPE_FORM);
  const leave = useConfirmDiscard(JSON.stringify(form) !== JSON.stringify(saved));
  const [errors, setErrors] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  // The answer to the last search that finished; `hits` is null when it failed.
  const [found, setFound] = useState<{ query: string; hits: FoodHit[] | null }>({ query: '', hits: [] });

  useEffect(() => {
    if (recipeId == null) return;
    loadRecipeTotals(db, recipeId)
      .then((r) => {
        if (!r) return setState('gone');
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
        setState('ready');
      })
      .catch((e) => {
        console.warn('Recipe did not load', e);
        setState('failed');
      });
  }, [db, recipeId, attempt]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      if (!query.trim()) return setFound({ query, hits: [] });
      searchLoggable(db, query, { includeRecipes: false })
        .catch((e) => {
          console.warn('Food search failed', e);
          return null;
        })
        .then((rows) => {
          if (!cancelled) setFound({ query, hits: rows && rows.slice(0, 8) });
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
    try {
      const savedId = await saveRecipe(draft, recipeId);
      leave(() => {
        router.back();
        if (recipeId == null) router.push({ pathname: '/foods/recipes/[id]' as never, params: { id: savedId } });
      });
    } catch (e) {
      alertFailed('Couldn’t save this recipe', e);
    }
  };

  const totals = formTotals(form);
  const title = <Stack.Screen options={{ title: recipeId == null ? 'New recipe' : 'Edit recipe' }} />;

  if (state !== 'ready') {
    return (
      <Screen>
        {title}
        {state === 'loading' ? (
          <Loading />
        ) : state === 'gone' ? (
          <EmptyState title="This recipe is gone" body="It was deleted from your recipes." action={{ label: 'Go back', onPress: () => router.back() }} />
        ) : (
          <EmptyState
            title="This recipe did not load"
            body="Try again. If that does not help, close oevBody and open it again."
            action={{
              label: 'Try again',
              onPress: () => {
                setState('loading');
                setAttempt((n) => n + 1);
              },
            }}
          />
        )}
      </Screen>
    );
  }

  return (
    <FooterScreen error={errors.join('\n')} actions={[{ label: 'Save recipe', onPress: () => void save(), primary: true }]}>
      {title}
      <Input label="Name" value={form.name} onChangeText={(name) => setForm((f) => ({ ...f, name }))} />

      <Field label="Ingredients">
        {form.items.map((item, index) => (
          <View key={item.foodKey} style={styles.itemRow}>
            <View style={styles.itemName}>
              <Text numberOfLines={1}>{item.name}</Text>
              {!item.per100 && (
                <Text variant="caption" color="textMuted">
                  Not in the food list any more, so it counts as 0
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
        <SearchField
          label="Search for an ingredient"
          placeholder="Add ingredient, such as płatki owsiane"
          value={query}
          onChangeText={setQuery}
        />
        {query.trim() && found.query === query && !found.hits?.length ? (
          <Text variant="caption" color="textMuted">
            {found.hits ? `No foods match “${query.trim()}”.` : 'Search did not work. Close oevBody and open it again.'}
          </Text>
        ) : null}
        <Rows>
          {found.hits?.map((hit) => <Row key={hit.key} title={hit.name} lines={[hit.subtitle]} onPress={() => void pick(hit)} />)}
        </Rows>
      </Field>

      <Input
        label="Servings"
        value={form.servings}
        onChangeText={(servings) => setForm((f) => ({ ...f, servings }))}
        keyboardType="decimal-pad"
        selectTextOnFocus
      />
      <Input
        label="Finished weight (g)"
        note="Weigh the cooked dish if it loses or gains water. Leave empty to use the weight of the ingredients."
        value={form.totalGrams}
        onChangeText={(totalGrams) => setForm((f) => ({ ...f, totalGrams }))}
        placeholder={String(rawWeight(form))}
        keyboardType="decimal-pad"
        accessibilityLabel="Finished weight in grams"
      />

      <Card title="Per serving">
        <Text variant="caption" color="textMuted">
          {totals.servingGrams} g
        </Text>
        <MacroRow macros={totals.perServing} />
      </Card>
    </FooterScreen>
  );
}

const styles = StyleSheet.create({
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  itemName: { flex: 1 },
  gramsInput: { width: 80, textAlign: 'right' },
});
