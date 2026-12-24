import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Button, EmptyState, IconButton, minTouch, Screen, spacing, Text, useTheme } from 'oev-design-system/native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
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
  const [status, setStatus] = useState<'loading' | 'failed' | 'ready'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [exists, setExists] = useState(false);
  const [title, setTitle] = useState('');
  const [rows, setRows] = useState<ExerciseForm[]>([{ ...EMPTY_EXERCISE }]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(() => JSON.stringify([title, rows]));
  const leave = useConfirmDiscard(JSON.stringify([title, rows]) !== saved);

  useEffect(() => {
    getPlanDay(weekday)
      .then((p) => {
        if (p) {
          setExists(true);
          setTitle(p.day.title);
          const planned = p.exercises.map(exerciseToForm);
          setRows(planned);
          setSaved(JSON.stringify([p.day.title, planned]));
        }
        setStatus('ready');
      })
      .catch((e) => {
        console.warn('Could not load the plan', e);
        setStatus('failed');
      });
  }, [weekday, attempt]);

  async function save() {
    const parsed = parsePlanDay(title, rows);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setSaving(true);
    try {
      await savePlanDay(weekday, parsed.value);
      leave(() => router.back());
    } catch (e) {
      setSaving(false);
      alertFailed('Couldn’t save plan', e);
    }
  }

  function makeRestDay() {
    Alert.alert(`Make ${weekdayName(weekday)} a rest day?`, 'Past workouts are kept.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Make rest day',
        style: 'destructive',
        onPress: () =>
          deletePlanDay(weekday)
            .then(() => leave(() => router.back()))
            .catch((e) => alertFailed('Couldn’t save plan', e)),
      },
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

  if (status !== 'ready') {
    return (
      <Screen>
        <Stack.Screen options={{ title: weekdayName(weekday) }} />
        {status === 'loading' ? (
          <ActivityIndicator color={colors.textMuted} accessibilityLabel="Loading your plan" style={styles.flex} />
        ) : (
          <EmptyState
            title="Your plan could not be loaded"
            action={{
              label: 'Try again',
              onPress: () => {
                setStatus('loading');
                setAttempt((n) => n + 1);
              },
            }}
          />
        )}
      </Screen>
    );
  }

  // On a card the field takes the screen's color, to stand out.
  const onCard = { backgroundColor: colors.background };

  return (
    <Screen scroll style={styles.content}>
      <Stack.Screen options={{ title: weekdayName(weekday) }} />
      <View style={styles.field}>
        <Label>Workout name</Label>
        <Input
          value={title}
          onChangeText={(t) => {
            setTitle(t);
            setError(null);
          }}
          accessibilityLabel="Workout name"
          placeholder="e.g. Push, Legs, Full body"
        />
      </View>

      {rows.map((r, i) => (
        <Card key={i}>
          <View style={styles.tools}>
            <Text variant="heading" style={styles.flex}>
              Exercise {i + 1}
            </Text>
            <IconButton icon="arrow.up" label={`Move exercise ${i + 1} up`} size={minTouch} onPress={() => move(i, -1)} disabled={i === 0} />
            <IconButton
              icon="arrow.down"
              label={`Move exercise ${i + 1} down`}
              size={minTouch}
              onPress={() => move(i, 1)}
              disabled={i === rows.length - 1}
            />
            <IconButton
              icon="xmark"
              label={`Remove exercise ${i + 1}`}
              size={minTouch}
              onPress={() => setRows((prev) => prev.filter((_, j) => j !== i))}
            />
          </View>
          <Input
            value={r.name}
            onChangeText={(name) => update(i, { name })}
            accessibilityLabel={`Name of exercise ${i + 1}`}
            placeholder="e.g. Bench press"
            style={onCard}
          />
          <View style={styles.numbers}>
            {(
              [
                ['sets', 'Sets', 'number-pad', undefined],
                ['reps', 'Reps', 'number-pad', undefined],
                ['weight', 'Weight in kg', 'decimal-pad', 'Bodyweight'],
              ] as const
            ).map(([key, label, kb, placeholder]) => (
              <View key={key} style={[styles.number, key === 'weight' && styles.wide]}>
                <Label>{label}</Label>
                <Input
                  value={r[key]}
                  onChangeText={(t) => update(i, { [key]: t })}
                  keyboardType={kb}
                  accessibilityLabel={`${label}, exercise ${i + 1}`}
                  placeholder={placeholder}
                  selectTextOnFocus
                  style={onCard}
                />
              </View>
            ))}
          </View>
        </Card>
      ))}

      <Button label="Add exercise" icon="plus" variant="soft" onPress={() => setRows((prev) => [...prev, { ...EMPTY_EXERCISE }])} />

      {error ? (
        <Text variant="caption" color="danger" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}

      <Button label="Save plan" onPress={save} loading={saving} />
      {exists && <Button label="Make this a rest day" variant="danger" onPress={makeRestDay} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  field: { gap: spacing.xs },
  tools: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  numbers: { flexDirection: 'row', gap: spacing.sm },
  number: { flex: 1, gap: spacing.xs },
  wide: { flex: 2 },
  flex: { flex: 1 },
});
