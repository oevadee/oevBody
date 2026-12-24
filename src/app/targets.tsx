import { router } from 'expo-router';
import { Button, Screen, spacing, Text } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Input } from '@/components/input';
import { Label } from '@/components/label';
import { saveDailyTarget, useDailyTarget } from '@/features/targets/store';
import { kcalFromMacros, parseTargetForm, targetToForm, type MacroKey, type TargetForm } from '@/features/targets/targets';
import type { Macros } from '@/features/food/macros';
import { useConfirmDiscard } from '@/hooks/use-confirm-discard';
import { alertFailed } from '@/lib/alert-failed';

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
  const [form, setForm] = useState<TargetForm>(() => targetToForm(initial));
  const [errors, setErrors] = useState<Partial<Record<MacroKey, string>>>({});

  const leave = useConfirmDiscard(JSON.stringify(form) !== JSON.stringify(targetToForm(initial)));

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
      leave(() => router.back());
    } catch (e) {
      alertFailed('Couldn’t save targets', e);
    }
  }

  return (
    <Screen scroll style={styles.content}>
      {FIELDS.map((f) => (
        <View key={f.key} style={styles.field}>
          <Label>{f.label}</Label>
          <View style={styles.inputRow}>
            <Input
              value={form[f.key]}
              onChangeText={(text) => {
                setForm((prev) => ({ ...prev, [f.key]: text }));
                setErrors((prev) => ({ ...prev, [f.key]: undefined }));
              }}
              keyboardType="decimal-pad"
              accessibilityLabel={`${f.label} in ${f.unit}`}
              placeholder="0"
              selectTextOnFocus
              style={styles.input}
            />
            <Text style={styles.unit}>{f.unit}</Text>
          </View>
          {errors[f.key] ? (
            <Text variant="caption" color="danger" accessibilityRole="alert">
              {errors[f.key]}
            </Text>
          ) : null}
        </View>
      ))}

      {macroKcal !== null && (
        <Text variant="caption" color="textMuted">
          Protein, carbs and fat add up to about {macroKcal} kcal.
        </Text>
      )}
      <Text variant="caption" color="textMuted">
        New targets apply from today. Earlier days keep the targets they had.
      </Text>

      <Button label="Save targets" onPress={save} />
    </Screen>
  );
}

function parseGrams(form: TargetForm) {
  const n = (k: MacroKey) => Number(form[k].trim().replace(',', '.'));
  return { proteinG: n('proteinG'), carbsG: n('carbsG'), fatG: n('fatG') };
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  field: { gap: spacing.xs },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: { flex: 1 },
  unit: { width: 40 },
});
