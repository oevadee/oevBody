import { router } from 'expo-router';
import { Button, Screen, Segmented, spacing, Text } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet, View, type KeyboardTypeOptions } from 'react-native';

import { Input } from '@/components/input';
import { EMPTY_FORM, validateCustomFood, type CustomFoodForm, type FormErrors } from '@/features/diet/custom-food';
import { customFoodKey } from '@/features/diet/food-ref';
import { createCustomFood } from '@/features/diet/repo';
import { kcalFromMacrosHint } from '@/features/diet/kcal-hint';
import { useConfirmDiscard } from '@/hooks/use-confirm-discard';

const BASES = [
  { value: 'g', label: 'g' },
  { value: 'ml', label: 'ml' },
] as const;

/** Modal: add a food by hand from its label (values per 100 g or 100 ml). */
export default function NewFoodScreen() {
  const [form, setForm] = useState<CustomFoodForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const leave = useConfirmDiscard(JSON.stringify(form) !== JSON.stringify(EMPTY_FORM));
  const set = (field: keyof CustomFoodForm) => (value: string) => setForm((f) => ({ ...f, [field]: value }));

  const save = async () => {
    const result = validateCustomFood(form);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    const id = await createCustomFood(result.value);
    leave(() => {
      router.back();
      router.push({ pathname: '/foods/[key]', params: { key: customFoodKey(id) } });
    });
  };

  const field = (label: string, key: keyof CustomFoodForm, keyboardType: KeyboardTypeOptions = 'default') => (
    <View style={styles.field}>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
      <Input value={form[key]} onChangeText={set(key)} keyboardType={keyboardType} accessibilityLabel={label} />
      {errors[key] ? (
        <Text variant="caption" color="danger">
          {errors[key]}
        </Text>
      ) : null}
    </View>
  );

  const hint = kcalFromMacrosHint(form);

  return (
    <Screen scroll style={styles.content}>
      {field('Name', 'name')}
      {field('Brand (optional)', 'brand')}

      <View style={styles.basisRow}>
        <Text variant="caption" color="textMuted">
          Values per 100
        </Text>
        <Segmented
          label="Values per 100"
          options={BASES}
          value={form.basis}
          onChange={(basis) => setForm((f) => ({ ...f, basis }))}
          style={styles.basis}
        />
      </View>

      {field('Calories (kcal)', 'kcal', 'decimal-pad')}
      {field('Protein (g)', 'proteinG', 'decimal-pad')}
      {field('Carbohydrates (g)', 'carbsG', 'decimal-pad')}
      {field('Fat (g)', 'fatG', 'decimal-pad')}
      {hint ? (
        <Text variant="caption" color="textMuted">
          {hint}
        </Text>
      ) : null}

      <Button label="Save food" onPress={save} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  field: { gap: spacing.xs },
  basisRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  basis: { width: 140 },
});
