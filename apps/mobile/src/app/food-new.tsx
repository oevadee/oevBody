import { EMPTY_FORM, validateCustomFood, type CustomFoodForm, type FormErrors } from '@oevbody/core/diet/custom-food';
import { customFoodKey } from '@oevbody/core/diet/food-ref';
import { kcalFromMacrosHint } from '@oevbody/core/diet/kcal-hint';
import { router } from 'expo-router';
import { FooterScreen, Segmented, Text } from 'oev-design-system/native';
import { useConfirmDiscard } from 'oev-design-system/navigation';
import { useState } from 'react';
import type { KeyboardTypeOptions } from 'react-native';

import { Field } from '@/components/field';
import { Input } from '@/components/input';
import { createCustomFood } from '@/features/diet/repo';
import { alertFailed } from '@/lib/alert-failed';

const BASES = [
  { value: 'g', label: '100 g' },
  { value: 'ml', label: '100 ml' },
] as const;

/** Modal: add a food by hand from its label (values per 100 g or 100 ml). */
export default function NewFoodScreen() {
  const [form, setForm] = useState<CustomFoodForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const leave = useConfirmDiscard(JSON.stringify(form) !== JSON.stringify(EMPTY_FORM));
  const set = (field: keyof CustomFoodForm) => (value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const save = async () => {
    const result = validateCustomFood(form);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    try {
      const id = await createCustomFood(result.value);
      leave(() => {
        router.back();
        router.push({ pathname: '/foods/[key]', params: { key: customFoodKey(id) } });
      });
    } catch (e) {
      alertFailed('Couldn’t save this food', e);
    }
  };

  const field = (label: string, key: keyof CustomFoodForm, keyboardType: KeyboardTypeOptions = 'default') => (
    <Input label={label} value={form[key]} onChangeText={set(key)} keyboardType={keyboardType} error={errors[key]} />
  );

  const hint = kcalFromMacrosHint(form);

  return (
    <FooterScreen actions={[{ label: 'Save food', onPress: () => void save(), primary: true }]}>
      {field('Name', 'name')}
      {field('Brand (optional)', 'brand')}

      <Field label="Values per">
        <Segmented
          label="Values per"
          options={BASES}
          value={form.basis}
          onChange={(basis) => setForm((f) => ({ ...f, basis }))}
        />
      </Field>

      {field('Calories (kcal)', 'kcal', 'decimal-pad')}
      {field('Protein (g)', 'proteinG', 'decimal-pad')}
      {field('Carbohydrates (g)', 'carbsG', 'decimal-pad')}
      {field('Fat (g)', 'fatG', 'decimal-pad')}
      {hint ? (
        <Text variant="caption" color="textMuted">
          {hint}
        </Text>
      ) : null}
    </FooterScreen>
  );
}
