'use client';

import { validateRecipe } from '@oevbody/core/recipes/draft';
import { addItem, EMPTY_RECIPE_FORM, formToDraft, formTotals, rawWeight, type EditorForm } from '@oevbody/core/recipes/editor';
import { ingredientGrams } from '@oevbody/core/recipes/macros';
import { Button, CancelButton, Card, EmptyState, IconButton, Page, Row, Rows, SearchField, TextField } from 'oev-design-system/web';
import { useMemo, useState, type FormEvent } from 'react';

import { matches } from '../data/catalogue';
import { useData } from '../data/DataProvider';
import { totalsOf } from '../data/derive';
import type { Food, Recipe } from '../data/types';
import { useRouter } from '../ui/router';
import { Icon } from '../ui/icons';
import { MacroRow } from '../ui/Macros';

const SHOWN = 8;

/** Writes a recipe, or edits the one with this id. */
export function RecipeScreen({ id }: { id?: string }) {
  const { recipes } = useData();
  const { navigate } = useRouter();
  const recipe = recipes.find((r) => r.id === id);
  if (id && !recipe) {
    return <EmptyState title="This recipe is gone" body="It may have been deleted." action={{ label: 'Go to Foods', onPress: () => navigate('/foods') }} />;
  }
  return <Editor recipe={recipe} />;
}

function toForm(recipe: Recipe, find: (key: string) => Food | undefined): EditorForm {
  return {
    name: recipe.name,
    servings: String(recipe.servings),
    // Left empty when it is the weight of the ingredients, so that it follows them.
    totalGrams: recipe.totalGrams === ingredientGrams(recipe.items) ? '' : String(recipe.totalGrams),
    items: totalsOf(recipe, find).items.map((item) => ({ ...item, grams: String(item.grams) })),
  };
}

function Editor({ recipe }: { recipe?: Recipe }) {
  const { findFood, saveRecipe } = useData();
  const { navigate } = useRouter();
  const [saved] = useState(() => (recipe ? toForm(recipe, findFood) : EMPTY_RECIPE_FORM));
  const [form, setForm] = useState(saved);
  const [errors, setErrors] = useState<string[]>([]);
  const totals = formTotals(form);
  const back = recipe ? `/foods/${encodeURIComponent(`recipe:${recipe.id}`)}` : '/foods';
  const set = (change: Partial<EditorForm>) => setForm((now) => ({ ...now, ...change }));

  const save = (event: FormEvent) => {
    event.preventDefault();
    const draft = formToDraft(form);
    const wrong = validateRecipe(draft);
    setErrors(wrong);
    if (wrong.length === 0) navigate(`/foods/${encodeURIComponent(`recipe:${saveRecipe(draft, recipe?.id)}`)}`);
  };
  return (
    <Page title={recipe ? 'Edit recipe' : 'New recipe'}>
      <div className="grid">
        <Card title="Ingredients">
          <IngredientSearch
            taken={form.items.map((i) => i.foodKey)}
            onPick={({ key, name, per100 }) => setForm((now) => addItem(now, { foodKey: key, name, per100 }))}
          />
          {form.items.length ? (
            <Rows>
              {form.items.map((item) => (
                <Row key={item.foodKey} title={item.name}>
                  <TextField
                    className="amount" aria-label={`Grams of ${item.name}`} inputMode="decimal" value={item.grams}
                    onChangeText={(grams) => set({ items: form.items.map((i) => (i === item ? { ...i, grams } : i)) })}
                  />
                  <span className="oev-note">g</span>
                  <IconButton size={32} icon={<Icon name="close" size={16} />} label={`Remove ${item.name}`} onPress={() => set({ items: form.items.filter((i) => i !== item) })} />
                </Row>
              ))}
            </Rows>
          ) : <p className="oev-muted">Search for the foods that go in it.</p>}
        </Card>
        <Card title="The dish">
          <form className="stack" onSubmit={save} noValidate>
            <TextField label="Name" autoCapitalize="sentences" maxLength={200} value={form.name} onChangeText={(name) => set({ name })} />
            <div className="fields">
              <TextField label="Servings" inputMode="decimal" value={form.servings} onChangeText={(servings) => set({ servings })} />
              <TextField label="Finished weight, g" inputMode="decimal" placeholder={String(rawWeight(form))} value={form.totalGrams} onChangeText={(totalGrams) => set({ totalGrams })} />
            </div>
            <p className="oev-note">Weigh the dish when it is done. Left empty, it is the weight of the ingredients.</p>
            <p className="oev-note">One serving, {totals.servingGrams} g</p>
            <MacroRow macros={totals.perServing} />
            {errors.length ? <div role="alert">{errors.map((error) => <p key={error} className="oev-error">{error}</p>)}</div> : null}
            <div className="row">
              <Button type="submit" label="Save recipe" />
              <CancelButton isChanged={JSON.stringify(form) !== JSON.stringify(saved)} onCancel={() => navigate(back)} />
            </div>
          </form>
        </Card>
      </div>
    </Page>
  );
}

function IngredientSearch({ taken, onPick }: { taken: string[]; onPick: (food: Food) => void }) {
  const { ownFoods, search } = useData();
  const [text, setText] = useState('');
  const found = useMemo(() => {
    if (!text.trim()) return [];
    // A recipe inside a recipe is not supported, as on the iPhone.
    const own = ownFoods.filter((f) => f.kind === 'custom' && matches(`${f.name} ${f.brand ?? ''}`, text));
    return [...own, ...search(text, SHOWN)].slice(0, SHOWN);
  }, [ownFoods, search, text]);
  return (
    <>
      <SearchField label="Search ingredients" value={text} onChangeText={setText} />
      {found.length ? (
        <Rows label="Found">
          {found.map((food) => {
            const isTaken = taken.includes(food.key);
            return (
              <Row
                key={food.key}
                title={food.name}
                lines={[
                  [food.brand, `${Math.round(food.per100.kcal)} kcal / 100 ${food.basis}`, isTaken && 'in this recipe'].filter(Boolean).join(' · '),
                ]}
                onPress={
                  isTaken
                    ? undefined
                    : () => {
                        onPick(food);
                        setText('');
                      }
                }
              >
                {isTaken ? null : <Icon name="plus" size={18} />}
              </Row>
            );
          })}
        </Rows>
      ) : text.trim() ? <p className="oev-muted">No foods match “{text.trim()}”. Add it on the Foods page first.</p> : null}
    </>
  );
}
