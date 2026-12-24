import { Button, Card, EmptyState, IconButton, TextField } from 'oev-design-system/web';
import { useMemo, useState, type FormEvent } from 'react';

import { validateRecipe } from '@/features/recipes/draft';
import { addItem, EMPTY_RECIPE_FORM, formToDraft, formTotals, rawWeight, type EditorForm } from '@/features/recipes/editor';
import { ingredientGrams } from '@/features/recipes/macros';

import { matches } from '../data/catalogue';
import { useData } from '../data/DataProvider';
import { totalsOf } from '../data/derive';
import type { Food, Recipe } from '../data/types';
import { useRouter } from '../router';
import { BackLink } from '../ui/BackLink';
import { DiscardDialog } from '../ui/Dialog';
import { Icon } from '../ui/icons';
import { MacroRow } from '../ui/Macros';

const SHOWN = 8;

/** Writes a recipe, or edits the one with this id. */
export function RecipePage({ id }: { id?: string }) {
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
  const [isAsking, setAsking] = useState(false);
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
    <div className="stack">
      <BackLink
        href={back} label={recipe ? recipe.name : 'Foods'}
        onClick={(event) => {
          if (JSON.stringify(form) === JSON.stringify(saved)) return;
          event.preventDefault();
          setAsking(true);
        }}
      />
      <h1 className="title">{recipe ? 'Edit recipe' : 'New recipe'}</h1>
      <div className="grid">
        <Card title="Ingredients">
          <IngredientSearch
            taken={form.items.map((i) => i.foodKey)}
            onPick={({ key, name, per100 }) => setForm((now) => addItem(now, { foodKey: key, name, per100 }))}
          />
          {form.items.length ? (
            <ul className="rows">
              {form.items.map((item) => (
                <li key={item.foodKey} className="item">
                  <span className="grow">{item.name}</span>
                  <TextField
                    className="amount" aria-label={`Grams of ${item.name}`} inputMode="decimal" value={item.grams}
                    onChangeText={(grams) => set({ items: form.items.map((i) => (i === item ? { ...i, grams } : i)) })}
                  />
                  <span className="oev-note">g</span>
                  <IconButton size={32} icon={<Icon name="close" size={16} />} label={`Remove ${item.name}`} onPress={() => set({ items: form.items.filter((i) => i !== item) })} />
                </li>
              ))}
            </ul>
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
            <Button type="submit" label="Save recipe" />
          </form>
        </Card>
      </div>
      <DiscardDialog open={isAsking} onDiscard={() => navigate(back)} onKeep={() => setAsking(false)} />
    </div>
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
      <TextField type="search" aria-label="Search ingredients" placeholder="Search ingredients" value={text} onChangeText={setText} />
      {found.length ? (
        <ul className="rows" aria-label="Found">
          {found.map((food) => (
            <li key={food.key}>
              <button
                type="button" className="item" disabled={taken.includes(food.key)}
                onClick={() => {
                  onPick(food);
                  setText('');
                }}
              >
                <span className="grow">
                  {food.name}
                  <span className="oev-note">{[food.brand, `${Math.round(food.per100.kcal)} kcal / 100 ${food.basis}`].filter(Boolean).join(' · ')}</span>
                </span>
                <Icon name="plus" size={18} />
              </button>
            </li>
          ))}
        </ul>
      ) : text.trim() ? <p className="oev-muted">No foods match “{text.trim()}”. Add it on the Foods page first.</p> : null}
    </>
  );
}
