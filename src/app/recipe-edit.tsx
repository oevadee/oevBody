import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Button, EmptyState, IconButton, minTouch, radius, Screen, spacing, Text, useTheme } from 'oev-design-system/native';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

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
import { alertFailed } from '@/lib/alert-failed';

/** Modal: create a recipe, or edit one when opened with ?id=. */
export default function RecipeEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const recipeId = id ? Number(id) : undefined;
  const db = useSQLiteContext();
  const { colors } = useTheme();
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
          <ActivityIndicator color={colors.textMuted} accessibilityLabel="Loading" style={styles.flex} />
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
    <Screen scroll style={styles.content}>
      {title}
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
      <Input
        value={query}
        onChangeText={setQuery}
        accessibilityLabel="Search for an ingredient"
        placeholder="Add ingredient, such as płatki owsiane"
        returnKeyType="search"
        autoCorrect={false}
        clearButtonMode="while-editing"
        style={styles.search}
      />
      {query.trim() && found.query === query && !found.hits?.length ? (
        <Text variant="caption" color="textMuted">
          {found.hits ? `No foods match “${query.trim()}”.` : 'Search did not work. Close oevBody and open it again.'}
        </Text>
      ) : null}
      {found.hits?.map((hit, index) => (
        <ListRow key={hit.key} title={hit.name} subtitle={hit.subtitle} isFirst={index === 0} onPress={() => pick(hit)} />
      ))}

      <Field label="Servings">
        <Input
          value={form.servings}
          onChangeText={(servings) => setForm((f) => ({ ...f, servings }))}
          keyboardType="decimal-pad"
          selectTextOnFocus
          accessibilityLabel="Servings"
        />
      </Field>
      <Field label="Finished weight (g)">
        <Input
          value={form.totalGrams}
          onChangeText={(totalGrams) => setForm((f) => ({ ...f, totalGrams }))}
          placeholder={String(rawWeight(form))}
          keyboardType="decimal-pad"
          accessibilityLabel="Finished weight in grams"
        />
        <Text variant="caption" color="textMuted">
          Weigh the cooked dish if it loses or gains water. Leave empty to use the weight of the ingredients.
        </Text>
      </Field>

      <Card>
        <Text variant="heading">Per serving</Text>
        <Text variant="caption" color="textMuted">
          {totals.servingGrams} g
        </Text>
        <MacroRow macros={totals.perServing} />
      </Card>

      {errors.map((e) => (
        <Text variant="caption" key={e} color="danger" accessibilityRole="alert">
          {e}
        </Text>
      ))}

      <Button label="Save recipe" onPress={save} />
    </Screen>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Label>{label}</Label>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  field: { gap: spacing.xs },
  flex: { flex: 1 },
  search: { borderRadius: radius.full },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  itemName: { flex: 1 },
  gramsInput: { width: 80, textAlign: 'right' },
});
