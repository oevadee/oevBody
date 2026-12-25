import { EMPTY_FORM, validateCustomFood, type CustomFoodForm } from '@oevbody/core/diet/custom-food';
import { kcalFromMacrosHint } from '@oevbody/core/diet/kcal-hint';
import { Button, Segmented, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { useData } from '../data/DataProvider';

import { Dialog } from './Dialog';

const NUMBERS = [
  { key: 'kcal', label: 'Calories, kcal' },
  { key: 'proteinG', label: 'Protein, g' },
  { key: 'carbsG', label: 'Carbs, g' },
  { key: 'fatG', label: 'Fat, g' },
] as const;

export function NewFoodDialog({ name, onClose, onAdded }: { name: string; onClose: () => void; onAdded: (key: string) => void }) {
  const { addFood } = useData();
  const [empty] = useState<CustomFoodForm>({ ...EMPTY_FORM, name });
  const [form, setForm] = useState(empty);
  const [isTried, setTried] = useState(false);
  const checked = validateCustomFood(form);
  const hint = kcalFromMacrosHint(form);
  const field = (key: Exclude<keyof CustomFoodForm, 'basis'>) => ({
    value: form[key],
    error: isTried && !checked.ok ? checked.errors[key] : null,
    onChangeText: (text: string) => setForm((now) => ({ ...now, [key]: text })),
  });

  const save = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (!checked.ok) return;
    const { name: title, brand, basis, kcal, proteinG, carbsG, fatG } = checked.value;
    onAdded(addFood({ name: title, brand: brand ?? null, basis: basis ?? 'g', per100: { kcal, proteinG, carbsG, fatG } }));
  };
  return (
    <Dialog title="New food" isChanged={JSON.stringify(form) !== JSON.stringify(empty)} onClose={onClose}>
      <form className="stack" onSubmit={save} noValidate>
        <div className="fields">
          <TextField label="Name" autoCapitalize="sentences" maxLength={200} {...field('name')} />
          <TextField label="Brand, if it has one" autoCapitalize="words" maxLength={200} {...field('brand')} />
        </div>
        <Segmented
          label="Values are per"
          options={[{ value: 'g', label: 'Per 100 g' }, { value: 'ml', label: 'Per 100 ml' }]}
          value={form.basis}
          onChange={(basis) => setForm((now) => ({ ...now, basis }))}
        />
        <div className="fields">
          {NUMBERS.map(({ key, label }) => <TextField key={key} label={label} inputMode="decimal" {...field(key)} />)}
        </div>
        {hint ? <p className="oev-note">{hint}</p> : null}
        <Button type="submit" label="Save food" />
      </form>
    </Dialog>
  );
}
