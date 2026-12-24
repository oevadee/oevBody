import { Button, Card, Chip, ConfirmDialog, EmptyState, Segmented, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { defaultMeal, isMeal, MEAL_LABELS, MEALS, type Meal } from '@/features/diet/meals';
import { macrosForAmount } from '@/features/food/macros';
import { dayKey, dayLabel, isDayKey } from '@/lib/date';

import { useData } from '../data/DataProvider';
import { totalsOf } from '../data/derive';
import type { Food } from '../data/types';
import { useRouter } from '../router';
import { BackLink } from '../ui/BackLink';
import { MacroRow } from '../ui/Macros';

export function FoodPage({ foodKey }: { foodKey: string }) {
  const { findFood, logFoods, deleteFood, deleteRecipe } = useData();
  const { query, navigate } = useRouter();
  const food = findFood(foodKey);
  const askedMeal = query.get('meal');
  const askedDate = query.get('date');
  const date = isDayKey(askedDate) ? askedDate : dayKey();
  const [meal, setMeal] = useState<Meal>(isMeal(askedMeal) ? askedMeal : defaultMeal());
  const [isDeleting, setDeleting] = useState(false);
  const [amount, setAmount] = useState(String(food?.servings[0]?.grams ?? 100));

  if (!food) {
    return <EmptyState title="This food is gone" body="It may have been deleted." action={{ label: 'Search foods', onPress: () => navigate('/foods') }} />;
  }
  const grams = Number(amount.replace(',', '.'));
  const isValid = Number.isFinite(grams) && grams > 0 && grams < 10000;
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!isValid) return;
    logFoods([{ date, meal, foodKey: food.key, name: food.name, grams, unit: food.basis, ...macrosForAmount(food.per100, grams) }]);
    navigate(date === dayKey() ? '/' : `/?date=${date}`);
  };

  const remove = () => {
    if (food.kind === 'recipe') deleteRecipe(recipeId(food));
    else deleteFood(food.key);
    navigate('/foods');
  };

  return (
    <div className="stack">
      <BackLink href={query.size ? `/foods?${query}` : '/foods'} label="Foods" />
      <div>
        <h1 className="title">{food.name}</h1>
        <p className="oev-muted">{[food.kind === 'recipe' ? 'Recipe' : food.kind === 'custom' ? 'My food' : null, food.brand].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="grid">
        <div className="stack">
          <Card title={`Per 100 ${food.basis}`}><MacroRow macros={food.per100} /></Card>
          {food.kind === 'recipe' ? <RecipeCard id={recipeId(food)} /> : null}
          {food.kind === 'catalog' ? null : (
            <div className="row">
              {food.kind === 'recipe' ? <Button variant="secondary" label="Edit recipe" onPress={() => navigate(`/recipe/${recipeId(food)}`)} /> : null}
              <Button variant="danger" label={food.kind === 'recipe' ? 'Delete recipe' : 'Delete food'} onPress={() => setDeleting(true)} />
            </div>
          )}
        </div>
        <Card title="Add to a meal">
          <form className="stack" onSubmit={add}>
            <TextField label={`Amount, ${food.basis}`} inputMode="decimal" value={amount} onChangeText={setAmount} error={isValid ? null : 'Enter an amount, such as 100.'} />
            {food.servings.length ? (
              <div className="row">
                {food.servings.map((s) => (
                  <Chip key={s.label} label={`${s.label}, ${s.grams} ${food.basis}`} selected={grams === s.grams} onPress={() => setAmount(String(s.grams))} />
                ))}
              </div>
            ) : null}
            <Segmented label="Meal" options={MEALS.map((value) => ({ value, label: MEAL_LABELS[value] }))} value={meal} onChange={setMeal} />
            <MacroRow macros={macrosForAmount(food.per100, grams)} />
            <Button type="submit" disabled={!isValid} label={`Add to ${MEAL_LABELS[meal].toLowerCase()}${date === dayKey() ? '' : `, ${dayLabel(date)}`}`} />
          </form>
        </Card>
      </div>
      <ConfirmDialog
        open={isDeleting}
        title={food.kind === 'recipe' ? 'Delete this recipe?' : 'Delete this food?'}
        message="Meals that you logged with it stay as they are."
        confirmLabel={food.kind === 'recipe' ? 'Delete recipe' : 'Delete food'}
        destructive
        onConfirm={remove}
        onCancel={() => setDeleting(false)}
      />
    </div>
  );
}

const recipeId = (food: Food) => food.key.slice('recipe:'.length);

/** What is in it, and one serving. */
function RecipeCard({ id }: { id: string }) {
  const { recipes, findFood } = useData();
  const recipe = recipes.find((r) => r.id === id);
  if (!recipe) return null;
  const { items, totals } = totalsOf(recipe, findFood);
  return (
    <>
      <Card title={`One serving, ${totals.servingGrams} g`}><MacroRow macros={totals.perServing} /></Card>
      <Card title="Ingredients">
        <ul className="rows">
          {items.map((item) => (
            <li key={item.foodKey} className="item"><span className="grow">{item.name}</span><span className="oev-note">{item.grams} g</span></li>
          ))}
        </ul>
        {totals.missing ? <p className="oev-note">A food that is gone counts as 0 kcal. Edit the recipe to replace it.</p> : null}
      </Card>
    </>
  );
}
