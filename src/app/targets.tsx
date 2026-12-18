import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { saveDailyTarget, useDailyTarget } from '@/features/targets/store';
import { kcalFromMacros, parseTargetForm, targetToForm, type MacroKey, type TargetForm } from '@/features/targets/targets';
import type { Macros } from '@/features/food/macros';
import { useTheme } from '@/hooks/use-theme';

const FIELDS: { key: MacroKey; label: string; unit: string }[] = [
  { key: 'kcal', label: 'Calories', unit: 'kcal' },
  { key: 'proteinG', label: 'Protein', unit: 'g' },
  { key: 'carbsG', label: 'Carbs', unit: 'g' },
  { key: 'fatG', label: 'Fat', unit: 'g' },
];

/** Set daily kcal / protein / carbs / fat targets. New values apply from today on. */
export default function TargetsScreen() {
  const current = useDailyTarget();
  // Remount the form when the stored target arrives so it starts from those values.
  return <TargetsForm key={current?.id ?? 'new'} initial={current} />;
}

function TargetsForm({ initial }: { initial: Macros | undefined }) {
  const theme = useTheme();
  const [form, setForm] = useState<TargetForm>(() => targetToForm(initial));
  const [errors, setErrors] = useState<Partial<Record<MacroKey, string>>>({});

  // Live hint: what the macro grams add up to, once all three are valid.
  const parsed = parseTargetForm(form);
  const macroErrors = parsed.ok ? [] : (['proteinG', 'carbsG', 'fatG'] as const).filter((k) => parsed.errors[k]);
  const macroKcal = macroErrors.length === 0 ? kcalFromMacros(parseGrams(form)) : null;

  async function save() {
    const parsed = parseTargetForm(form);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    try {
      await saveDailyTarget(parsed.value);
      router.back();
    } catch (e) {
      Alert.alert('Couldn’t save targets', e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{
          title: 'Daily targets',
          headerRight: () => (
            <Pressable onPress={save} hitSlop={8}>
              <ThemedText type="smallBold">Save</ThemedText>
            </Pressable>
          ),
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}>
        {FIELDS.map((f) => (
          <View key={f.key} style={styles.field}>
            <ThemedText type="smallBold">{f.label}</ThemedText>
            <View style={styles.inputRow}>
              <TextInput
                value={form[f.key]}
                onChangeText={(text) => {
                  setForm((prev) => ({ ...prev, [f.key]: text }));
                  setErrors((prev) => ({ ...prev, [f.key]: undefined }));
                }}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={theme.textSecondary}
                selectTextOnFocus
                style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
              />
              <ThemedText style={styles.unit}>{f.unit}</ThemedText>
            </View>
            {errors[f.key] ? (
              <ThemedText type="small" style={styles.error}>
                {errors[f.key]}
              </ThemedText>
            ) : null}
          </View>
        ))}

        {macroKcal !== null && (
          <ThemedText type="small" themeColor="textSecondary">
            Protein, carbs and fat add up to about {macroKcal} kcal.
          </ThemedText>
        )}
        <ThemedText type="small" themeColor="textSecondary">
          New targets apply from today. Earlier days keep the targets they had.
        </ThemedText>
      </ScrollView>
    </ThemedView>
  );
}

function parseGrams(form: TargetForm) {
  const n = (k: MacroKey) => Number(form[k].trim().replace(',', '.'));
  return { proteinG: n('proteinG'), carbsG: n('carbsG'), fatG: n('fatG') };
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three },
  field: { gap: Spacing.one },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  input: { flex: 1, borderRadius: 12, paddingHorizontal: Spacing.three, paddingVertical: 12, fontSize: 17 },
  unit: { width: 40 },
  error: { color: '#E5484D' },
});
