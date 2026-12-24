import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Button, IconButton, minTouch, Screen, spacing, Text, useTheme } from 'oev-design-system/native';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Input } from '@/components/input';
import { Label } from '@/components/label';
import { EMPTY_EXERCISE, exerciseToForm, parsePlanDay, weekdayName, type ExerciseForm } from '@/features/training/plan';
import { deletePlanDay, getPlanDay, savePlanDay } from '@/features/training/repo';
import { useConfirmDiscard } from '@/hooks/use-confirm-discard';
import { alertFailed } from '@/lib/alert-failed';

/** Edit the workout for one weekday: a name plus exercises with target sets × reps @ weight. */
export default function PlanDayEditScreen() {
  const { colors } = useTheme();
  const weekday = Number(useLocalSearchParams<{ weekday: string }>().weekday);
  const [loaded, setLoaded] = useState(false);
  const [exists, setExists] = useState(false);
  const [title, setTitle] = useState('');
  const [rows, setRows] = useState<ExerciseForm[]>([{ ...EMPTY_EXERCISE }]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(() => JSON.stringify([title, rows]));
  const leave = useConfirmDiscard(JSON.stringify([title, rows]) !== saved);

  useEffect(() => {
    getPlanDay(weekday).then((p) => {
      if (p) {
        setExists(true);
        setTitle(p.day.title);
        const planned = p.exercises.map(exerciseToForm);
        setRows(planned);
        setSaved(JSON.stringify([p.day.title, planned]));
      }
      setLoaded(true);
    });
  }, [weekday]);

  async function save() {
    const parsed = parsePlanDay(title, rows);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    try {
      await savePlanDay(weekday, parsed.value);
      leave(() => router.back());
    } catch (e) {
      alertFailed('Couldn’t save plan', e);
    }
  }

  function makeRestDay() {
    Alert.alert(`Make ${weekdayName(weekday)} a rest day?`, 'Past workouts are kept.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Rest day', style: 'destructive', onPress: () => deletePlanDay(weekday).then(() => leave(() => router.back())) },
    ]);
  }

  function update(i: number, patch: Partial<ExerciseForm>) {
    setRows((prev) => prev.map((r, j) => (j === i ? { ...r, ...patch } : r)));
    setError(null);
  }

  function move(i: number, by: -1 | 1) {
    setRows((prev) => {
      const j = i + by;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  return (
    <Screen scroll style={styles.content}>
      <Stack.Screen
        options={{ title: weekdayName(weekday) }}
      />
      <View style={styles.field}>
        <Label>Workout name</Label>
        <Input
          value={title}
          onChangeText={(t) => {
            setTitle(t);
            setError(null);
          }}
          placeholder="e.g. Push, Legs, Full body"
        />
      </View>

      {rows.map((r, i) => (
        <View key={i} style={[styles.exercise, { borderColor: colors.line }]}>
          <Input value={r.name} onChangeText={(name) => update(i, { name })} placeholder={`Exercise ${i + 1}, e.g. Bench press`} />
          <View style={styles.tools}>
            <IconButton icon="arrow.up" label="Move up" size={minTouch} onPress={() => move(i, -1)} disabled={i === 0} />
            <IconButton icon="arrow.down" label="Move down" size={minTouch} onPress={() => move(i, 1)} disabled={i === rows.length - 1} />
            <IconButton
              icon="xmark"
              label="Remove exercise"
              size={minTouch}
              onPress={() => setRows((prev) => prev.filter((_, j) => j !== i))}
            />
          </View>
          <View style={styles.numbers}>
            {(
              [
                ['sets', 'Sets', 'number-pad'],
                ['reps', 'Reps', 'number-pad'],
                ['weight', 'kg (empty = bodyweight)', 'decimal-pad'],
              ] as const
            ).map(([key, label, kb]) => (
              <View key={key} style={key === 'weight' ? styles.flex2 : styles.flex}>
                <Text variant="caption" color="textMuted">
                  {label}
                </Text>
                <Input value={r[key]} onChangeText={(t) => update(i, { [key]: t })} keyboardType={kb} selectTextOnFocus />
              </View>
            ))}
          </View>
        </View>
      ))}

      <Button label="Add exercise" icon="plus" variant="soft" onPress={() => setRows((prev) => [...prev, { ...EMPTY_EXERCISE }])} />

      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}

      <Button label="Save plan" onPress={save} disabled={!loaded} />
      {exists && <Button label="Make this a rest day" variant="danger" onPress={makeRestDay} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  field: { gap: spacing.xs },
  exercise: { gap: spacing.sm, paddingBottom: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
  tools: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
  numbers: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  flex2: { flex: 2 },
});
