import { Button, Card, Chip, EmptyState, Segmented, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { defaultMeal, isMeal, MEAL_LABELS, MEALS, type Meal } from '@/features/diet/meals';
import { macrosForAmount } from '@/features/food/macros';
import { dayKey, dayLabel, isDayKey } from '@/lib/date';

import { useData } from '../data/store';
import { useRouter } from '../router';
import { MacroRow } from '../ui/Macros';
import { BackLink } from '../ui/BackLink';

export function FoodPage({ foodKey }: { foodKey: string }) {
  const { foods, logFood } = useData();
  const { query, navigate } = useRouter();
  const food = foods.find((f) => f.key === foodKey);
  const askedMeal = query.get('meal');
  const askedDate = query.get('date');
  const date = isDayKey(askedDate) ? askedDate : dayKey();
  const [meal, setMeal] = useState<Meal>(isMeal(askedMeal) ? askedMeal : defaultMeal());
  const [amount, setAmount] = useState(String(food?.servings[0]?.grams ?? 100));

  if (!food) {
    return <EmptyState title="This food is gone" body="It may have been deleted." action={{ label: 'Search foods', onPress: () => navigate('/foods') }} />;
  }
  const grams = Number(amount.replace(',', '.'));
  const isValid = Number.isFinite(grams) && grams > 0 && grams < 10000;
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!isValid) return;
    logFood(food, grams, meal, date);
    navigate(date === dayKey() ? '/' : `/?date=${date}`);
  };

  return (
    <div className="stack">
      <BackLink href={query.size ? `/foods?${query}` : '/foods'} label="Foods" />
      <div>
        <h1 className="title">{food.name}</h1>
        <p className="oev-muted">{[food.kind === 'recipe' ? 'Recipe' : food.kind === 'custom' ? 'My food' : null, food.brand].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="grid">
        <Card title={`Per 100 ${food.basis}`}><MacroRow macros={food.per100} /></Card>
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
    </div>
  );
}
