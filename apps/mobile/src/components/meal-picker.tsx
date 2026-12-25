import { Segmented } from 'oev-design-system/native';

import { MEAL_LABELS, MEALS, type Meal } from '@/features/diet/meals';

const OPTIONS = MEALS.map((value) => ({ value, label: MEAL_LABELS[value] }));

export function MealPicker({ value, onChange }: { value: Meal; onChange: (meal: Meal) => void }) {
  return <Segmented label="Meal" options={OPTIONS} value={value} onChange={onChange} />;
}
