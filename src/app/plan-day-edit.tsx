import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { EMPTY_EXERCISE, exerciseToForm, parsePlanDay, weekdayName, type ExerciseForm } from '@/features/training/plan';
import { deletePlanDay, getPlanDay, savePlanDay } from '@/features/training/repo';
import { useTheme } from '@/hooks/use-theme';

/** Edit the workout for one weekday: a name plus exercises with target sets × reps @ weight. */
export default function PlanDayEditScreen() {
  const theme = useTheme();
  const weekday = Number(useLocalSearchParams<{ weekday: string }>().weekday);
  const [loaded, setLoaded] = useState(false);
  const [exists, setExists] = useState(false);
  const [title, setTitle] = useState('');
  const [rows, setRows] = useState<ExerciseForm[]>([{ ...EMPTY_EXERCISE }]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getPlanDay(weekday).then((p) => {
      if (p) {
        setExists(true);
        setTitle(p.day.title);
        setRows(p.exercises.map(exerciseToForm));
      }
      setLoaded(true);
    });
  }, [weekday]);

  const inputStyle = [styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }];

  async function save() {
    const parsed = parsePlanDay(title, rows);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    try {
      await savePlanDay(weekday, parsed.value);
      router.back();
    } catch (e) {
      Alert.alert('Couldn’t save plan', e instanceof Error ? e.message : String(e));
    }
  }

  function makeRestDay() {
    Alert.alert(`Make ${weekdayName(weekday)} a rest day?`, 'Past workouts are kept.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Rest day', style: 'destructive', onPress: () => deletePlanDay(weekday).then(() => router.back()) },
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
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{
          title: weekdayName(weekday),
          headerRight: () => (
            <Pressable onPress={save} hitSlop={8} disabled={!loaded}>
              <ThemedText type="smallBold">Save</ThemedText>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <View style={styles.field}>
          <ThemedText type="smallBold">Workout name</ThemedText>
          <TextInput
            value={title}
            onChangeText={(t) => {
              setTitle(t);
              setError(null);
            }}
            placeholder="e.g. Push, Legs, Full body"
            placeholderTextColor={theme.textSecondary}
            style={inputStyle}
          />
        </View>

        {rows.map((r, i) => (
          <View key={i} style={[styles.exercise, { borderColor: theme.backgroundSelected }]}>
            <View style={styles.rowHeader}>
              <TextInput
                value={r.name}
                onChangeText={(name) => update(i, { name })}
                placeholder={`Exercise ${i + 1}, e.g. Bench press`}
                placeholderTextColor={theme.textSecondary}
                style={[inputStyle, styles.flex]}
              />
              <Pressable onPress={() => move(i, -1)} hitSlop={6} accessibilityLabel="Move up" disabled={i === 0}>
                <ThemedText themeColor={i === 0 ? 'backgroundSelected' : 'textSecondary'}>↑</ThemedText>
              </Pressable>
              <Pressable onPress={() => move(i, 1)} hitSlop={6} accessibilityLabel="Move down" disabled={i === rows.length - 1}>
                <ThemedText themeColor={i === rows.length - 1 ? 'backgroundSelected' : 'textSecondary'}>↓</ThemedText>
              </Pressable>
              <Pressable onPress={() => setRows((prev) => prev.filter((_, j) => j !== i))} hitSlop={6} accessibilityLabel="Remove exercise">
                <ThemedText themeColor="textSecondary">✕</ThemedText>
              </Pressable>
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
                  <ThemedText type="small" themeColor="textSecondary">
                    {label}
                  </ThemedText>
                  <TextInput
                    value={r[key]}
                    onChangeText={(t) => update(i, { [key]: t })}
                    keyboardType={kb}
                    selectTextOnFocus
                    style={inputStyle}
                  />
                </View>
              ))}
            </View>
          </View>
        ))}

        <Pressable onPress={() => setRows((prev) => [...prev, { ...EMPTY_EXERCISE }])} style={styles.add}>
          <ThemedText type="linkPrimary">+ Add exercise</ThemedText>
        </Pressable>

        {error ? (
          <ThemedText type="small" style={styles.error}>
            {error}
          </ThemedText>
        ) : null}

        {exists && (
          <Pressable onPress={makeRestDay} style={styles.add}>
            <ThemedText type="small" style={styles.error}>
              Make this a rest day
            </ThemedText>
          </Pressable>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three },
  field: { gap: Spacing.one },
  input: { borderRadius: 12, paddingHorizontal: Spacing.three, paddingVertical: 10, fontSize: 17 },
  exercise: { gap: Spacing.two, paddingBottom: Spacing.three, borderBottomWidth: StyleSheet.hairlineWidth },
  rowHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  numbers: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
  flex2: { flex: 2 },
  add: { paddingVertical: Spacing.two },
  error: { color: '#E5484D' },
});
