import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Button, EmptyState, IconButton, minTouch, radius, Screen, spacing, Text, useTheme } from 'oev-design-system/native';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Label } from '@/components/label';
import { Card } from '@/components/card';
import { CoachIntro } from '@/components/coach-intro';
import { Tap } from '@/components/tap';
import { figures } from '@/constants/figures';
import { userDb } from '@/db/user/client';
import { planDay, planExercise, setLog, workoutSession } from '@/db/user/schema';
import { useCoachProfile } from '@/features/coach/repo';
import { supportsFormCheck } from '@/features/form-check/exercises';
import { formatTarget, WEEKDAYS, weekdayName, weekdayOf } from '@/features/training/plan';
import { startWorkout } from '@/features/training/repo';
import { alertFailed } from '@/lib/alert-failed';
import { dayKey, dayLabel } from '@/lib/date';

export default function TrainScreen() {
  const [attempt, setAttempt] = useState(0);
  // A live query keeps its error, so trying again starts them anew.
  return <Training key={attempt} onRetry={() => setAttempt((n) => n + 1)} />;
}

/** Intro chat with the coach first; then today's workout, Ask coach, the week strip and recent workouts. */
function Training({ onRetry }: { onRetry: () => void }) {
  const { colors } = useTheme();
  const today = dayKey();
  const weekday = weekdayOf(today);

  const weekQuery = useLiveQuery(
    userDb
      .select({ weekday: planDay.weekday, title: planDay.title, count: sql<number>`count(${planExercise.id})` })
      .from(planDay)
      .leftJoin(planExercise, eq(planExercise.planDayId, planDay.id))
      .groupBy(planDay.id),
  );
  const todayQuery = useLiveQuery(
    userDb
      .select({ name: planExercise.name, sets: planExercise.sets, reps: planExercise.reps, weightKg: planExercise.weightKg })
      .from(planExercise)
      .innerJoin(planDay, eq(planExercise.planDayId, planDay.id))
      .where(eq(planDay.weekday, weekday))
      .orderBy(asc(planExercise.position)),
    [weekday],
  );
  const openQuery = useLiveQuery(
    userDb
      .select({ id: workoutSession.id })
      .from(workoutSession)
      .where(and(eq(workoutSession.date, today), isNull(workoutSession.finishedAt)))
      .orderBy(desc(workoutSession.startedAt))
      .limit(1),
    [today],
  );
  const historyQuery = useLiveQuery(
    userDb
      .select({
        id: workoutSession.id,
        date: workoutSession.date,
        title: workoutSession.title,
        finishedAt: workoutSession.finishedAt,
        sets: sql<number>`count(${setLog.id})`,
        volume: sql<number>`coalesce(sum(${setLog.reps} * ${setLog.weightKg}), 0)`,
      })
      .from(workoutSession)
      .leftJoin(setLog, eq(setLog.sessionId, workoutSession.id))
      .groupBy(workoutSession.id)
      .orderBy(desc(workoutSession.date), desc(workoutSession.startedAt))
      .limit(30),
  );

  const profile = useCoachProfile();
  const queries = [weekQuery, todayQuery, openQuery, historyQuery];
  const week = weekQuery.data;
  const todayPlan = todayQuery.data;
  const open = openQuery.data;
  const history = historyQuery.data;

  const todayTitle = week?.find((w) => w.weekday === weekday)?.title;
  const openId = open?.[0]?.id;

  async function start() {
    try {
      const id = openId ?? (await startWorkout(today));
      router.push({ pathname: '/train/[id]' as never, params: { id } });
    } catch (e) {
      alertFailed('Couldn’t start workout', e);
    }
  }

  if (queries.some((q) => q.error)) {
    return (
      <Screen>
        <EmptyState title="Your training could not be loaded" action={{ label: 'Try again', onPress: onRetry }} />
      </Screen>
    );
  }
  if (profile === undefined || queries.some((q) => !q.updatedAt)) {
    return (
      <Screen>
        <ActivityIndicator color={colors.textMuted} accessibilityLabel="Loading your training" style={styles.flex} />
      </Screen>
    );
  }
  if (profile === null) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: 'Meet your coach' }} />
        <CoachIntro />
      </View>
    );
  }

  const formCheckExercise = (todayPlan ?? []).find((e) => supportsFormCheck(e.name));

  async function formCheck() {
    if (!formCheckExercise) return;
    try {
      const id = openId ?? (await startWorkout(today));
      router.push({ pathname: '/train/[id]' as never, params: { id } });
      router.push({
        pathname: '/form-check',
        params: {
          sessionId: String(id),
          exercise: formCheckExercise.name,
          weight: formCheckExercise.weightKg == null ? '' : String(formCheckExercise.weightKg),
        },
      });
    } catch (e) {
      alertFailed('Couldn’t start workout', e);
    }
  }

  return (
    <Screen scroll style={styles.content}>
      <Card>
        <View>
          <Text variant="caption" color="textMuted">
            Today · {weekdayName(weekday)}
          </Text>
          <Text variant="heading">{todayTitle ?? 'Rest day'}</Text>
        </View>
        {(todayPlan ?? []).map((e, i) => (
          <View key={i} style={styles.exercise}>
            <Text variant="caption" color="textMuted" style={styles.number}>
              {i + 1}
            </Text>
            <Text style={styles.flex} numberOfLines={1}>
              {e.name}
            </Text>
            <Text variant="caption" color="textMuted">
              {formatTarget(e)}
            </Text>
          </View>
        ))}
        {!todayTitle && (
          <Text variant="caption" color="textMuted">
            Nothing planned. Rest up, or start a workout anyway.
          </Text>
        )}
        <View style={styles.startRow}>
          <Button
            label={openId ? 'Continue workout' : todayTitle ? 'Start workout' : 'Start a workout anyway'}
            onPress={start}
            style={styles.start}
          />
          {formCheckExercise && (
            <IconButton
              icon="video"
              label={`Check your ${formCheckExercise.name} form with the camera`}
              size={minTouch}
              onPress={formCheck}
            />
          )}
        </View>
      </Card>

      <Tap
        onPress={() => router.push('/coach')}
        style={[styles.coach, { backgroundColor: colors.surface }]}
        accessibilityLabel="Ask the AI coach">
        <View style={[styles.coachIcon, { backgroundColor: colors.accentSoft }]}>
          <SymbolView name="sparkles" size={22} tintColor={colors.accentText} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.name}>Ask coach</Text>
          <Text variant="caption" color="textMuted">
            Change the plan or get next week’s weights
          </Text>
        </View>
        <SymbolView name="chevron.right" size={14} weight="semibold" tintColor={colors.textMuted} />
      </Tap>

      <Card>
        <Text variant="heading">This week</Text>
        <View style={styles.week}>
          {WEEKDAYS.map((d) => {
            const plan = week?.find((w) => w.weekday === d.weekday);
            const isToday = d.weekday === weekday;
            const color = plan ? 'text' : 'textMuted';
            return (
              <Tap
                key={d.weekday}
                hitSlop={spacing.xs / 2}
                onPress={() => router.push({ pathname: '/plan-day-edit', params: { weekday: d.weekday } })}
                accessibilityLabel={`Edit ${d.long}${isToday ? ', today' : ''}: ${plan ? plan.title : 'rest'}`}
                style={[
                  styles.day,
                  { backgroundColor: plan ? colors.accentSoft : 'transparent', borderColor: isToday ? colors.accentText : 'transparent' },
                ]}>
                <Label color={color}>{d.short.slice(0, 1)}</Label>
                <Text color={color} style={figures.dayTag} numberOfLines={1}>
                  {plan ? plan.title : 'Rest'}
                </Text>
              </Tap>
            );
          })}
        </View>
      </Card>

      {history.length === 0 ? (
        <EmptyState title="No workouts yet" body="Start a workout above, and it shows up here." />
      ) : (
        <Card>
          <Text variant="heading">Recent</Text>
          <View>
            {history.map((h, i) => (
              <Tap
                key={h.id}
                onPress={() => router.push({ pathname: '/train/[id]' as never, params: { id: h.id } })}
                style={[styles.history, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line }]}>
                <Text numberOfLines={1}>{h.title}</Text>
                <Text variant="caption" color="textMuted" numberOfLines={1}>
                  {[
                    dayLabel(h.date, today),
                    h.finishedAt ? null : 'In progress',
                    `${h.sets} ${h.sets === 1 ? 'set' : 'sets'}`,
                    h.volume > 0 ? `${Math.round(h.volume).toLocaleString('en-US')} kg` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </Tap>
            ))}
          </View>
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { gap: spacing.md },
  flex: { flex: 1 },
  coach: { borderRadius: radius.lg, borderCurve: 'continuous', padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  coachIcon: { width: 44, height: 44, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  number: { width: 20 },
  startRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  start: { flex: 1 },
  // Reaches into the card's padding, so that seven days still fit a finger.
  week: { flexDirection: 'row', gap: spacing.xs, marginHorizontal: -spacing.sm },
  day: {
    flex: 1,
    minHeight: 56,
    borderWidth: 2,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  history: { minHeight: minTouch, justifyContent: 'center', paddingVertical: spacing.sm },
  name: { fontWeight: '600' },
});
