import { asc, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Button, EmptyState, minTouch, Screen, spacing, Text, useTheme } from 'oev-design-system/native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { Input } from '@/components/input';
import { Tap } from '@/components/tap';
import { userDb } from '@/db/user/client';
import { planDay, planExercise, setLog, workoutSession } from '@/db/user/schema';
import { supportsFormCheck } from '@/features/form-check/exercises';
import {
  formatSet,
  formatTarget,
  nextSetPrefill,
  parseSet,
  volumeKg,
  type LoggedSet,
  type PlannedExercise,
} from '@/features/training/plan';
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
import { alertFailed } from '@/lib/alert-failed';
import { dayLabel } from '@/lib/date';

type LastTime = { date: string; sets: LoggedSet[] } | null;

export default function WorkoutScreen() {
  const [attempt, setAttempt] = useState(0);
  // A live query keeps its error, so trying again starts them anew.
  return <Workout key={attempt} onRetry={() => setAttempt((n) => n + 1)} />;
}

/** One workout: log sets per exercise, with the plan's target and last time's sets as a guide. */
function Workout({ onRetry }: { onRetry: () => void }) {
  const { colors } = useTheme();
  const id = Number(useLocalSearchParams<{ id: string }>().id);

  const sessionQuery = useLiveQuery(userDb.select().from(workoutSession).where(eq(workoutSession.id, id)), [id]);
  const session = sessionQuery.data[0];
  const weekday = weekdayFromRef(session?.plannedSessionRef ?? null) ?? 0;
  const planQuery = useLiveQuery(
    userDb
      .select({ name: planExercise.name, sets: planExercise.sets, reps: planExercise.reps, weightKg: planExercise.weightKg })
      .from(planExercise)
      .innerJoin(planDay, eq(planExercise.planDayId, planDay.id))
      .where(eq(planDay.weekday, weekday))
      .orderBy(asc(planExercise.position)),
    [weekday],
  );
  const plan = planQuery.data;
  const setsQuery = useLiveQuery(
    userDb.select().from(setLog).where(eq(setLog.sessionId, id)).orderBy(asc(setLog.setIndex), asc(setLog.id)),
    [id],
  );
  const sets = setsQuery.data;
  const queries = [sessionQuery, planQuery, setsQuery];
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
    const logged = new Set(sets.map((s) => s.exerciseId.toLowerCase()));
    for (const p of plan) if (!finished || logged.has(p.name.toLowerCase())) add(p.name, p);
    for (const s of sets) add(s.exerciseId);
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

  if (queries.some((q) => q.error)) {
    return (
      <Screen>
        <EmptyState title="This workout could not be loaded" action={{ label: 'Try again', onPress: onRetry }} />
      </Screen>
    );
  }
  if (queries.some((q) => !q.updatedAt)) {
    return (
      <Screen>
        <ActivityIndicator color={colors.textMuted} accessibilityLabel="Loading this workout" style={styles.flex} />
      </Screen>
    );
  }
  if (!session) {
    return (
      <Screen>
        <EmptyState title="This workout is gone" body="It was deleted." action={{ label: 'Go back', onPress: () => router.back() }} />
      </Screen>
    );
  }

  const volume = volumeKg(sets);

  function addExercise() {
    const n = newName.trim();
    if (!n) return;
    setExtra((prev) => [...prev, n]);
    setNewName('');
  }

  function confirmDelete() {
    Alert.alert('Delete this workout?', 'Its logged sets are deleted too.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        // Closed first, so that the screen does not say that the workout is gone on its way out.
        onPress: () => {
          router.back();
          deleteWorkout(id).catch((e) => alertFailed('Couldn’t delete workout', e));
        },
      },
    ]);
  }

  function finish() {
    finishWorkout(id)
      .then(() => router.back())
      .catch((e) => alertFailed('Couldn’t finish workout', e));
  }

  function reopen() {
    reopenWorkout(id).catch((e) => alertFailed('Couldn’t edit workout', e));
  }

  return (
    <Screen scroll style={styles.content}>
      <Stack.Screen options={{ title: session.title }} />
      <Text variant="caption" color="textMuted">
        {dayLabel(session.date)} · {sets.length} {sets.length === 1 ? 'set' : 'sets'}
        {volume > 0 ? ` · ${volume.toLocaleString('en-US')} kg` : ''}
        {finished ? ' · Finished' : ''}
      </Text>

      {exercises.length === 0 && (
        <EmptyState
          title={finished ? 'Nothing logged' : 'No exercises yet'}
          body={finished ? 'This workout was finished without any sets.' : 'Add an exercise below to start logging.'}
        />
      )}

      {exercises.map((e) => (
        <ExerciseCard
          key={e.name.toLowerCase()}
          sessionId={id}
          name={e.name}
          planned={e.planned}
          sets={sets.filter((s) => s.exerciseId.toLowerCase() === e.name.toLowerCase())}
          lastTime={lastTime[e.name] ?? null}
          readOnly={finished}
        />
      ))}

      {!finished && (
        <View style={styles.inputRow}>
          <Input
            value={newName}
            onChangeText={setNewName}
            onSubmitEditing={addExercise}
            placeholder="Add another exercise"
            accessibilityLabel="Name of another exercise"
            returnKeyType="done"
            style={styles.flex}
          />
          <Button label="Add" accessibilityLabel="Add exercise" variant="soft" onPress={addExercise} />
        </View>
      )}

      {finished ? (
        <Button label="Edit workout" variant="secondary" onPress={reopen} />
      ) : (
        <Button label="Finish workout" onPress={finish} />
      )}
      <Button label="Delete workout" variant="danger" onPress={confirmDelete} />
    </Screen>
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
  // On a card the field takes the screen's color, to stand out.
  const inputStyle = [styles.flex, { backgroundColor: colors.background }];

  async function add() {
    const parsed = parseSet(shown.reps, shown.weight);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    try {
      await logSet(sessionId, name, { reps: parsed.reps, weightKg: parsed.weightKg });
    } catch (e) {
      alertFailed('Couldn’t log set', e);
      return;
    }
    setInput(null);
    setError(null);
  }

  function remove(s: SetRow, i: number) {
    Alert.alert(`Delete set ${i + 1}?`, formatSet(s), [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteSet(s.id).catch((e) => alertFailed('Couldn’t delete set', e)) },
    ]);
  }

  return (
    <Card>
      <View style={styles.head}>
        <Text variant="heading">{name}</Text>
        {planned && (
          <Text variant="caption" color="textMuted">
            Plan: {formatTarget(planned)}
          </Text>
        )}
        {lastTime && lastTime.sets.length > 0 && (
          <Text variant="caption" color="textMuted">
            Last time ({dayLabel(lastTime.date)}): {lastTime.sets.map(formatSet).join(', ')}
          </Text>
        )}
      </View>
      {sets.map((s, i) => (
        <Tap
          key={s.id}
          disabled={readOnly}
          accessibilityHint={readOnly ? undefined : 'Touch and hold to delete'}
          accessibilityActions={readOnly ? undefined : [{ name: 'delete', label: 'Delete' }]}
          onAccessibilityAction={() => remove(s, i)}
          onLongPress={() => remove(s, i)}
          style={styles.setRow}>
          <Text variant="caption" color="textMuted" style={styles.setNo}>
            {i + 1}
          </Text>
          <Text>{formatSet(s)}</Text>
        </Tap>
      ))}
      {!readOnly && (
        <>
          <View style={styles.inputRow}>
            <Input
              value={shown.reps}
              onChangeText={(reps) => setInput({ ...shown, reps })}
              keyboardType="number-pad"
              placeholder="reps"
              accessibilityLabel={`Reps of ${name}`}
              selectTextOnFocus
              style={inputStyle}
            />
            <Text variant="caption" color="textMuted">
              ×
            </Text>
            <Input
              value={shown.weight}
              onChangeText={(weight) => setInput({ ...shown, weight })}
              keyboardType="decimal-pad"
              placeholder="kg"
              accessibilityLabel={`Weight in kg for ${name}`}
              selectTextOnFocus
              style={inputStyle}
            />
            <Button label="Log set" accessibilityLabel={`Log set for ${name}`} variant="soft" onPress={add} />
          </View>
          {error ? (
            <Text variant="caption" color="danger" accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          {supportsFormCheck(name) && (
            <Button
              label="Count reps with camera"
              icon="video"
              variant="secondary"
              onPress={() =>
                router.push({ pathname: '/form-check', params: { sessionId: String(sessionId), exercise: name, weight: shown.weight } })
              }
            />
          )}
          {sets.length > 0 && (
            <Text variant="caption" color="textMuted">
              Touch and hold a set to delete it.
            </Text>
          )}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  head: { gap: spacing.xs },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: minTouch },
  setNo: { width: 20 },
});
