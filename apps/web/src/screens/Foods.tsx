'use client';

import { isMeal, MEAL_LABELS } from '@oevbody/core/diet/meals';
import { Button, Card, EmptyState, Page, Row, Rows, SearchField, Segmented } from 'oev-design-system/web';
import { useMemo, useState } from 'react';

import { matches } from '../data/catalogue';
import { useData } from '../data/DataProvider';
import type { Food } from '../data/types';
import { useRouter } from '../ui/router';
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

export function FoodsScreen() {
  const { ownFoods, search } = useData();
  const { query, navigate } = useRouter();
  const [text, setText] = useState('');
  const [shown, setShown] = useState<Shown>('all');
  const [isAdding, setAdding] = useState(false);
  const meal = query.get('meal');
  const passOn = query.size ? `?${query}` : '';
  const open = (key: string) => `/foods/${encodeURIComponent(key)}${passOn}`;

  const typed = text.trim();
  // Your own first: they are few, and what you eat most.
  const found = useMemo(
    () => [
      ...ownFoods.filter((f) => (shown === 'all' || f.kind === shown) && matches(`${f.name} ${f.brand ?? ''}`, text)),
      ...(shown === 'all' ? search(text) : []),
    ],
    [ownFoods, search, text, shown],
  );

  return (
    <Page
      title="Foods"
      subtitle={isMeal(meal) ? `Adding to ${MEAL_LABELS[meal].toLowerCase()}` : null}
      actions={
        <>
          <Button variant="soft" icon={<Icon name="plus" size={18} />} label="New food" onPress={() => setAdding(true)} />
          <Button variant="secondary" icon={<Icon name="plus" size={18} />} label="New recipe" onPress={() => navigate('/recipe')} />
        </>
      }
    >
      <SearchField label="Search foods" placeholder="Search foods, such as twaróg" value={text} onChangeText={setText} autoFocus={isMeal(meal)} />
      <Segmented label="Which foods" options={SHOWN} value={shown} onChange={setShown} />
      {found.length === 0 ? (
        <EmptyState
          title={typed ? `No foods match “${typed}”` : shown === 'recipe' ? 'No recipes yet' : shown === 'custom' ? 'No foods of your own yet' : 'Search for a food'}
          body={!typed && shown === 'all' ? 'There are about 25,000 foods from Polish shops. Your own foods and recipes show here first.' : 'Add it once, and you can log it any time.'}
          action={shown === 'recipe' ? { label: 'Write a recipe', onPress: () => navigate('/recipe') } : { label: 'Add a food', onPress: () => setAdding(true) }}
        />
      ) : (
        <Card>
          <Rows>
            {found.map((food) => (
              <Row key={food.key} title={food.name} lines={[describe(food)]} href={open(food.key)}>
                <Icon name="right" size={18} />
              </Row>
            ))}
          </Rows>
        </Card>
      )}
      <p className="oev-note">
        Food data from <a href="https://world.openfoodfacts.org">Open Food Facts</a> contributors, under the{' '}
        <a href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License</a>.
      </p>
      {isAdding ? <NewFoodDialog name={typed} onClose={() => setAdding(false)} onAdded={(key) => navigate(open(key))} /> : null}
    </Page>
  );
}
