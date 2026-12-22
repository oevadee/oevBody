import { router } from 'expo-router';
import { useTheme } from 'oev-design-system';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { EMPTY_FORM, validateCustomFood, type CustomFoodForm, type FormErrors } from '@/features/diet/custom-food';
import { customFoodKey } from '@/features/diet/food-ref';
import { createCustomFood } from '@/features/diet/repo';
import { kcalFromMacrosHint } from '@/features/diet/kcal-hint';

/** Modal: add a food by hand from its label (values per 100 g or 100 ml). */
export default function NewFoodScreen() {
  const { colors } = useTheme();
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
      <ThemedText type="small" themeColor="textMuted">
        {label}
      </ThemedText>
      <TextInput
        value={form[key]}
        onChangeText={set(key)}
        keyboardType={keyboardType}
        accessibilityLabel={label}
        style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1 }]}
      />
      {errors[key] ? (
        <ThemedText type="small" themeColor="danger">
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
          <ThemedText type="small" themeColor="textMuted">
            Values per 100
          </ThemedText>
          {(['g', 'ml'] as const).map((b) => (
            <Pressable
              key={b}
              onPress={() => setForm((f) => ({ ...f, basis: b }))}
              accessibilityRole="radio"
              accessibilityState={{ selected: form.basis === b }}
              style={[styles.chip, { backgroundColor: form.basis === b ? colors.accent : colors.surface }]}>
              <ThemedText type="small" style={{ color: form.basis === b ? colors.onAccent : colors.text }}>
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
          <ThemedText type="small" themeColor="textMuted">
            {hint}
          </ThemedText>
        ) : null}

        <Pressable onPress={save} accessibilityRole="button" style={[styles.button, { backgroundColor: colors.accent }]}>
          <ThemedText type="smallBold" style={{ color: colors.onAccent }}>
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
  basisRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  chip: { borderRadius: 999, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  button: { borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
});
