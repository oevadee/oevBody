import { Button, EmptyState, Segmented, TextField } from 'oev-design-system/web';
import { useMemo, useState } from 'react';

import { isMeal, MEAL_LABELS } from '@/features/diet/meals';
import { foldForSearch } from '@/features/food/fold';

import { useData } from '../data/store';
import type { Food } from '../data/types';
import { Link, useRouter } from '../router';
import { Icon } from '../ui/icons';
import { NewFoodDialog } from '../ui/NewFoodDialog';

type Shown = 'all' | 'recipe' | 'custom';
const SHOWN = [
  { value: 'all', label: 'All foods' },
  { value: 'recipe', label: 'Recipes' },
  { value: 'custom', label: 'My foods' },
] as const;

const describe = (f: Food) =>
  [f.kind === 'recipe' ? 'Recipe' : f.kind === 'custom' ? 'My food' : null, f.brand, `${Math.round(f.per100.kcal)} kcal / 100 ${f.basis}`]
    .filter(Boolean)
    .join(' · ');

export function FoodsPage() {
  const { foods } = useData();
  const { query, navigate } = useRouter();
  const [text, setText] = useState('');
  const [shown, setShown] = useState<Shown>('all');
  const [isAdding, setAdding] = useState(false);
  const meal = query.get('meal');
  const passOn = query.size ? `?${query}` : '';
  const open = (food: Food) => `/foods/${encodeURIComponent(food.key)}${passOn}`;

  const found = useMemo(() => {
    const words = foldForSearch(text).split(/\s+/).filter(Boolean);
    return foods.filter((f) => {
      const name = foldForSearch(`${f.name} ${f.brand ?? ''}`);
      return (shown === 'all' || f.kind === shown) && words.every((word) => name.includes(word));
    });
  }, [foods, text, shown]);

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="title">Foods</h1>
          {isMeal(meal) ? <p className="oev-muted">Adding to {MEAL_LABELS[meal].toLowerCase()}</p> : null}
        </div>
        <Button variant="soft" icon={<Icon name="plus" size={18} />} label="New food" onPress={() => setAdding(true)} />
      </div>
      <TextField type="search" aria-label="Search foods" placeholder="Search foods, such as twaróg" value={text} onChangeText={setText} autoFocus={isMeal(meal)} />
      <Segmented label="Which foods" options={SHOWN} value={shown} onChange={setShown} />
      {found.length === 0 ? (
        <EmptyState
          title={text.trim() ? `No foods match “${text.trim()}”` : 'Nothing here yet'}
          body="Add it once, and you can log it any time."
          action={{ label: 'Add a food', onPress: () => setAdding(true) }}
        />
      ) : (
        <ul className="oev-card rows flush">
          {found.map((food) => (
            <li key={food.key}>
              <Link href={open(food)} className="item">
                <span className="grow">{food.name}<span className="oev-note">{describe(food)}</span></span>
                <Icon name="right" size={18} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {isAdding ? <NewFoodDialog name={text.trim()} onClose={() => setAdding(false)} onAdded={(food) => navigate(open(food))} /> : null}
    </div>
  );
}
