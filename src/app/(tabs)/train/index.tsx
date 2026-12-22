import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Button, IconButton, minTouch, radius, Screen, spacing, Text, useTheme } from 'oev-design-system/native';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Label, SectionLabel } from '@/components/label';
import { Card } from '@/components/card';
import { CoachIntro } from '@/components/coach-intro';
import { BottomTabInset } from '@/constants/layout';
import { figures } from '@/constants/figures';
import { userDb } from '@/db/user/client';
import { planDay, planExercise, setLog, workoutSession } from '@/db/user/schema';
import { useCoachProfile } from '@/features/coach/repo';
import { supportsFormCheck } from '@/features/form-check/exercises';
import { formatTarget, WEEKDAYS, weekdayName, weekdayOf } from '@/features/training/plan';
import { startWorkout } from '@/features/training/repo';
import { dayKey, dayLabel } from '@/lib/date';

/** Intro chat with the coach first; then Ask coach, today's workout, the week strip and recent workouts. */
export default function TrainScreen() {
  const { colors } = useTheme();
  const today = dayKey();
  const weekday = weekdayOf(today);

  const { data: week } = useLiveQuery(
    userDb
      .select({ weekday: planDay.weekday, title: planDay.title, count: sql<number>`count(${planExercise.id})` })
      .from(planDay)
      .leftJoin(planExercise, eq(planExercise.planDayId, planDay.id))
      .groupBy(planDay.id),
  );
  const { data: todayPlan } = useLiveQuery(
    userDb
      .select({ name: planExercise.name, sets: planExercise.sets, reps: planExercise.reps, weightKg: planExercise.weightKg })
      .from(planExercise)
      .innerJoin(planDay, eq(planExercise.planDayId, planDay.id))
      .where(eq(planDay.weekday, weekday))
      .orderBy(asc(planExercise.position)),
    [weekday],
  );
  const { data: open } = useLiveQuery(
    userDb
      .select({ id: workoutSession.id })
      .from(workoutSession)
      .where(and(eq(workoutSession.date, today), isNull(workoutSession.finishedAt)))
      .orderBy(desc(workoutSession.id))
      .limit(1),
    [today],
  );
  const { data: history } = useLiveQuery(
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
      .orderBy(desc(workoutSession.date), desc(workoutSession.id))
      .limit(30),
  );

  const profile = useCoachProfile();

  const todayTitle = week?.find((w) => w.weekday === weekday)?.title;
  const openId = open?.[0]?.id;

  async function start() {
    try {
      const id = openId ?? (await startWorkout(today));
      router.push({ pathname: '/train/[id]' as never, params: { id } });
    } catch (e) {
      Alert.alert('Couldn’t start workout', e instanceof Error ? e.message : String(e));
    }
  }

  if (profile === undefined) return <Screen>{null}</Screen>;
  if (profile === null) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: 'Meet your coach', headerLargeTitle: false }} />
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
      Alert.alert('Couldn’t start workout', e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Pressable
          onPress={() => router.push('/coach')}
          style={[styles.coachButton, { backgroundColor: colors.accent }]}
          accessibilityLabel="Ask the AI coach">
          <View style={[styles.coachIcon, { backgroundColor: `${colors.onAccent}24` }]}>
            <SymbolView name="sparkles" size={24} tintColor={colors.onAccent} />
          </View>
          <View style={styles.flex}>
            <Text variant="heading" color="onAccent">
              Ask coach
            </Text>
            <Text variant="caption" color="onAccent">
              Change the plan or get next week’s weights
            </Text>
          </View>
          <SymbolView name="chevron.right" size={16} weight="bold" tintColor={colors.onAccent} />
        </Pressable>

        <Card>
          <SectionLabel>TODAY · {weekdayName(weekday).toUpperCase()}</SectionLabel>
          <Text variant="heading">{todayTitle ?? 'Rest day'}</Text>
          {(todayPlan ?? []).map((e, i) => (
            <View key={i} style={styles.exercise}>
              <View style={[styles.number, { backgroundColor: colors.accentSoft }]}>
                <Label color="accent">{i + 1}</Label>
              </View>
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

        <SectionLabel>THIS WEEK</SectionLabel>
        <View style={styles.week}>
          {WEEKDAYS.map((d) => {
            const plan = week?.find((w) => w.weekday === d.weekday);
            const isToday = d.weekday === weekday;
            const fg = isToday ? colors.onAccent : plan ? colors.text : colors.textMuted;
            return (
              <Pressable
                key={d.weekday}
                onPress={() => router.push({ pathname: '/plan-day-edit', params: { weekday: d.weekday } })}
                accessibilityLabel={`Edit ${d.long}: ${plan ? plan.title : 'rest'}`}
                style={[
                  styles.day,
                  isToday
                    ? { backgroundColor: colors.accent }
                    : { borderColor: colors.line, borderWidth: 1, backgroundColor: plan ? colors.surface : 'transparent' },
                ]}>
                <Label style={{ color: fg }}>{d.short.slice(0, 1)}</Label>
                <Text style={[figures.dayTag, { color: fg }]} numberOfLines={1}>
                  {plan ? plan.title : 'Rest'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <SectionLabel>RECENT</SectionLabel>
        {(history ?? []).length === 0 ? (
          <Text variant="caption" color="textMuted">
            No workouts yet. Start today’s workout above.
          </Text>
        ) : (
          (history ?? []).map((h) => (
            <Pressable
              key={h.id}
              onPress={() => router.push({ pathname: '/train/[id]' as never, params: { id: h.id } })}
              style={[styles.history, { backgroundColor: colors.surface }]}>
              <View style={styles.flex}>
                <Text style={styles.historyTitle} numberOfLines={1}>
                  {h.title}
                </Text>
                <Text variant="caption" color="textMuted">
                  {dayLabel(h.date, today)}
                  {h.finishedAt ? '' : ' · in progress'}
                </Text>
              </View>
              <Label>
                {h.sets} {h.sets === 1 ? 'set' : 'sets'}
                {h.volume > 0 ? ` · ${Math.round(h.volume).toLocaleString('en-US')} kg` : ''}
              </Label>
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: BottomTabInset + spacing.md },
  flex: { flex: 1 },
  coachButton: { borderRadius: radius.lg, padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  coachIcon: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  number: { width: 24, height: 24, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  startRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  start: { flex: 1 },
  week: { flexDirection: 'row', gap: spacing.xs },
  day: { flex: 1, height: 56, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xs / 2 },
  history: { borderRadius: radius.lg, padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  historyTitle: { fontWeight: '600' },
});
