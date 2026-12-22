import { asc, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useTheme } from 'oev-design-system';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { userDb } from '@/db/user/client';
import { planDay, planExercise, setLog, workoutSession } from '@/db/user/schema';
import { supportsFormCheck } from '@/features/form-check/exercises';
import { formatSet, formatTarget, nextSetPrefill, parseSet, volumeKg, type LoggedSet, type PlannedExercise } from '@/features/training/plan';
import {
  deleteSet,
  deleteWorkout,
  finishWorkout,
  lastTimeSets,
  logSet,
  reopenWorkout,
  weekdayFromRef,
  type SetRow,
} from '@/features/training/repo';
import { dayLabel } from '@/lib/date';

type LastTime = { date: string; sets: LoggedSet[] } | null;

/** One workout: log sets per exercise, with the plan's target and last time's sets as a guide. */
export default function WorkoutScreen() {
  const { colors } = useTheme();
  const id = Number(useLocalSearchParams<{ id: string }>().id);

  const { data: sessionRows } = useLiveQuery(userDb.select().from(workoutSession).where(eq(workoutSession.id, id)), [id]);
  const session = sessionRows?.[0];
  const weekday = weekdayFromRef(session?.plannedSessionRef ?? null) ?? 0;
  const { data: plan } = useLiveQuery(
    userDb
      .select({ name: planExercise.name, sets: planExercise.sets, reps: planExercise.reps, weightKg: planExercise.weightKg })
      .from(planExercise)
      .innerJoin(planDay, eq(planExercise.planDayId, planDay.id))
      .where(eq(planDay.weekday, weekday))
      .orderBy(asc(planExercise.position)),
    [weekday],
  );
  const { data: sets } = useLiveQuery(
    userDb.select().from(setLog).where(eq(setLog.sessionId, id)).orderBy(asc(setLog.setIndex), asc(setLog.id)),
    [id],
  );
  const [extra, setExtra] = useState<string[]>([]);
  const [newName, setNewName] = useState('');
  const finished = session?.finishedAt != null;

  // Exercises in plan order, then anything logged or added that isn't in the plan.
  // A finished workout shows only what was actually done.
  const exercises = useMemo(() => {
    const out: { name: string; planned?: PlannedExercise }[] = [];
    const seen = new Set<string>();
    const add = (name: string, planned?: PlannedExercise) => {
      const k = name.trim().toLowerCase();
      if (!k || seen.has(k)) return;
      seen.add(k);
      out.push({ name, planned });
    };
    const logged = new Set((sets ?? []).map((s) => s.exerciseId.toLowerCase()));
    for (const p of plan ?? []) if (!finished || logged.has(p.name.toLowerCase())) add(p.name, p);
    for (const s of sets ?? []) add(s.exerciseId);
    for (const n of extra) add(n);
    return out;
  }, [plan, sets, extra, finished]);

  const [lastTime, setLastTime] = useState<Record<string, LastTime>>({});
  const namesKey = exercises.map((e) => e.name).join('\n');
  useEffect(() => {
    let alive = true;
    const names = namesKey ? namesKey.split('\n') : [];
    Promise.all(names.map((n) => lastTimeSets(n, id).then((r) => [n, r] as const))).then((pairs) => {
      if (alive) setLastTime(Object.fromEntries(pairs));
    });
    return () => {
      alive = false;
    };
  }, [namesKey, id]);

  if (!session) return <ThemedView style={styles.container} />;

  const allSets = sets ?? [];

  function addExercise() {
    const n = newName.trim();
    if (!n) return;
    setExtra((prev) => [...prev, n]);
    setNewName('');
  }

  function confirmDelete() {
    Alert.alert('Delete this workout?', 'Its logged sets are deleted too.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteWorkout(id).then(() => router.back()) },
    ]);
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{
          title: session.title,
          headerRight: () => (
            <Pressable onPress={() => (finished ? reopenWorkout(id) : finishWorkout(id).then(() => router.back()))} hitSlop={8}>
              <ThemedText type="smallBold">{finished ? 'Edit' : 'Finish'}</ThemedText>
            </Pressable>
          ),
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}>
        <ThemedText type="small" themeColor="textMuted">
          {dayLabel(session.date)} · {allSets.length} {allSets.length === 1 ? 'set' : 'sets'}
          {volumeKg(allSets) > 0 ? ` · ${volumeKg(allSets)} kg total` : ''}
          {finished ? ' · finished' : ''}
        </ThemedText>

        {exercises.length === 0 && (
          <ThemedText type="small" themeColor="textMuted">
            {finished ? 'Nothing was logged in this workout.' : 'No plan for this day. Add an exercise below to start logging.'}
          </ThemedText>
        )}

        {exercises.map((e) => (
          <ExerciseCard
            key={e.name.toLowerCase()}
            sessionId={id}
            name={e.name}
            planned={e.planned}
            sets={allSets.filter((s) => s.exerciseId.toLowerCase() === e.name.toLowerCase())}
            lastTime={lastTime[e.name] ?? null}
            readOnly={finished}
          />
        ))}

        {!finished && (
          <View style={styles.inputRow}>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              onSubmitEditing={addExercise}
              placeholder="Add another exercise"
              placeholderTextColor={colors.textMuted}
              returnKeyType="done"
              style={[styles.input, styles.flex, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1 }]}
            />
            <Pressable onPress={addExercise} hitSlop={8}>
              <ThemedText type="linkPrimary">Add</ThemedText>
            </Pressable>
          </View>
        )}

        <Pressable onPress={confirmDelete} style={styles.delete}>
          <ThemedText type="small" themeColor="danger">
            Delete workout
          </ThemedText>
        </Pressable>
      </ScrollView>
    </ThemedView>
  );
}

function ExerciseCard(props: {
  sessionId: number;
  name: string;
  planned?: PlannedExercise;
  sets: SetRow[];
  lastTime: LastTime;
  readOnly: boolean;
}) {
  const { sessionId, name, planned, sets, lastTime, readOnly } = props;
  const { colors } = useTheme();
  // null = follow the suggestion; once Adi types, keep what he typed until the set is logged.
  const [input, setInput] = useState<{ reps: string; weight: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = input ?? nextSetPrefill(sets, lastTime?.sets ?? [], planned);
  const inputStyle = [styles.input, styles.flex, { color: colors.text, backgroundColor: colors.background, borderColor: colors.line, borderWidth: 1 }];

  async function add() {
    const parsed = parseSet(shown.reps, shown.weight);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    await logSet(sessionId, name, { reps: parsed.reps, weightKg: parsed.weightKg });
    setInput(null);
    setError(null);
  }

  function remove(s: SetRow, i: number) {
    Alert.alert(`Delete set ${i + 1}?`, formatSet(s), [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteSet(s.id) },
    ]);
  }

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1 }]}>
      <View style={styles.inputRow}>
        <ThemedText type="smallBold" style={styles.flex} numberOfLines={1}>
          {name}
        </ThemedText>
        {planned && (
          <ThemedText type="small" themeColor="textMuted">
            {formatTarget(planned)}
          </ThemedText>
        )}
      </View>
      {lastTime && lastTime.sets.length > 0 && (
        <ThemedText type="small" themeColor="textMuted">
          Last time ({dayLabel(lastTime.date)}): {lastTime.sets.map(formatSet).join(', ')}
        </ThemedText>
      )}
      {sets.map((s, i) => (
        <Pressable key={s.id} onLongPress={readOnly ? undefined : () => remove(s, i)} style={styles.setRow}>
          <ThemedText type="small" themeColor="textMuted" style={styles.setNo}>
            {i + 1}
          </ThemedText>
          <ThemedText type="small">{formatSet(s)}</ThemedText>
        </Pressable>
      ))}
      {!readOnly && (
        <>
          <View style={styles.inputRow}>
            <TextInput
              value={shown.reps}
              onChangeText={(reps) => setInput({ ...shown, reps })}
              keyboardType="number-pad"
              placeholder="reps"
              placeholderTextColor={colors.textMuted}
              selectTextOnFocus
              style={inputStyle}
            />
            <ThemedText type="small" themeColor="textMuted">
              ×
            </ThemedText>
            <TextInput
              value={shown.weight}
              onChangeText={(weight) => setInput({ ...shown, weight })}
              keyboardType="decimal-pad"
              placeholder="kg"
              placeholderTextColor={colors.textMuted}
              selectTextOnFocus
              style={inputStyle}
            />
            <Pressable onPress={add} style={[styles.addSet, { backgroundColor: colors.accent }]} accessibilityLabel={`Log set for ${name}`}>
              <ThemedText type="smallBold" style={{ color: colors.onAccent }}>
                Log set
              </ThemedText>
            </Pressable>
          </View>
          {error ? (
            <ThemedText type="small" themeColor="danger">
              {error}
            </ThemedText>
          ) : null}
          {supportsFormCheck(name) && (
            <Pressable
              onPress={() =>
                router.push({ pathname: '/form-check', params: { sessionId: String(sessionId), exercise: name, weight: shown.weight } })
              }
              hitSlop={8}>
              <ThemedText type="linkPrimary">Count reps with camera</ThemedText>
            </Pressable>
          )}
          {sets.length > 0 && (
            <ThemedText type="small" themeColor="textMuted">
              Long-press a set to delete it.
            </ThemedText>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: BottomTabInset + Spacing.three },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  input: { borderRadius: 10, paddingHorizontal: Spacing.two, paddingVertical: 8, fontSize: 17 },
  flex: { flex: 1 },
  setRow: { flexDirection: 'row', gap: Spacing.two, paddingVertical: Spacing.half },
  setNo: { width: 20 },
  addSet: { borderRadius: 10, paddingHorizontal: Spacing.three, paddingVertical: 10 },
  delete: { paddingVertical: Spacing.two },
});
