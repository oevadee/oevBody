import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { EMPTY_FORM, validateCustomFood, type CustomFoodForm, type FormErrors } from '@/features/diet/custom-food';
import { customFoodKey } from '@/features/diet/food-ref';
import { createCustomFood } from '@/features/diet/repo';
import { kcalFromMacrosHint } from '@/features/diet/kcal-hint';
import { useTheme } from '@/hooks/use-theme';

/** Modal: add a food by hand from its label (values per 100 g or 100 ml). */
export default function NewFoodScreen() {
  const theme = useTheme();
  const [form, setForm] = useState<CustomFoodForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const set = (field: keyof CustomFoodForm) => (value: string) => setForm((f) => ({ ...f, [field]: value }));

  const save = async () => {
    const result = validateCustomFood(form);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    const id = await createCustomFood(result.value);
    router.back();
    router.push({ pathname: '/foods/[key]', params: { key: customFoodKey(id) } });
  };

  const field = (label: string, key: keyof CustomFoodForm, keyboardType: KeyboardTypeOptions = 'default') => (
    <View style={styles.field}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <TextInput
        value={form[key]}
        onChangeText={set(key)}
        keyboardType={keyboardType}
        accessibilityLabel={label}
        style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
      />
      {errors[key] ? (
        <ThemedText type="small" style={styles.error}>
          {errors[key]}
        </ThemedText>
      ) : null}
    </View>
  );

  const hint = kcalFromMacrosHint(form);

  return (
    <ThemedView style={styles.container}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        {field('Name', 'name')}
        {field('Brand (optional)', 'brand')}

        <View style={styles.basisRow}>
          <ThemedText type="small" themeColor="textSecondary">
            Values per 100
          </ThemedText>
          {(['g', 'ml'] as const).map((b) => (
            <Pressable
              key={b}
              onPress={() => setForm((f) => ({ ...f, basis: b }))}
              accessibilityRole="radio"
              accessibilityState={{ selected: form.basis === b }}
              style={[styles.chip, { backgroundColor: form.basis === b ? theme.text : theme.backgroundElement }]}>
              <ThemedText type="small" style={{ color: form.basis === b ? theme.background : theme.text }}>
                {b}
              </ThemedText>
            </Pressable>
          ))}
        </View>

        {field('Calories (kcal)', 'kcal', 'decimal-pad')}
        {field('Protein (g)', 'proteinG', 'decimal-pad')}
        {field('Carbohydrates (g)', 'carbsG', 'decimal-pad')}
        {field('Fat (g)', 'fatG', 'decimal-pad')}
        {hint ? (
          <ThemedText type="small" themeColor="textSecondary">
            {hint}
          </ThemedText>
        ) : null}

        <Pressable onPress={save} accessibilityRole="button" style={[styles.button, { backgroundColor: theme.text }]}>
          <ThemedText type="smallBold" style={{ color: theme.background }}>
            Save food
          </ThemedText>
        </Pressable>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three },
  field: { gap: Spacing.one },
  input: { borderRadius: 12, paddingHorizontal: Spacing.three, paddingVertical: 12, fontSize: 17 },
  error: { color: '#D93025' },
  basisRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  chip: { borderRadius: 999, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  button: { borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
});
