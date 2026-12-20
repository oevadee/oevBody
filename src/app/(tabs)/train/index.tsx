import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Link, router } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CoachIntro } from '@/components/coach-intro';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { userDb } from '@/db/user/client';
import { planDay, planExercise, setLog, workoutSession } from '@/db/user/schema';
import { useCoachProfile } from '@/features/coach/repo';
import { formatTarget, WEEKDAYS, weekdayName, weekdayOf } from '@/features/training/plan';
import { startWorkout } from '@/features/training/repo';
import { useTheme } from '@/hooks/use-theme';
import { dayKey, dayLabel } from '@/lib/date';

/** Intro chat with the coach first; then Ask coach, today's workout, the weekly plan and past workouts. */
export default function TrainScreen() {
  const theme = useTheme();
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

  if (profile === undefined) return <ThemedView style={styles.container} />;
  if (profile === null) {
    return (
      <ThemedView style={styles.container}>
        <CoachIntro />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Link href="/coach" asChild>
          <Pressable style={[styles.coachButton, { backgroundColor: theme.accent }]} accessibilityLabel="Ask the AI coach">
            <ThemedText type="subtitle" style={[styles.coachTitle, { color: theme.onAccent }]}>
              Ask coach
            </ThemedText>
            <ThemedText type="small" style={{ color: theme.onAccent }}>
              Change your plan, or get next week’s progression
            </ThemedText>
          </Pressable>
        </Link>

        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line, borderWidth: 1 }]}>
          <ThemedText type="smallBold" themeColor="textMuted">
            TODAY · {weekdayName(weekday).toUpperCase()}
          </ThemedText>
          <ThemedText type="default" style={styles.todayTitle}>
            {todayTitle ?? 'Rest day'}
          </ThemedText>
          {(todayPlan ?? []).map((e, i) => (
            <View key={i} style={styles.row}>
              <ThemedText type="small" style={styles.flex} numberOfLines={1}>
                {e.name}
              </ThemedText>
              <ThemedText type="small" themeColor="textMuted">
                {formatTarget(e)}
              </ThemedText>
            </View>
          ))}
          <Pressable onPress={start} style={[styles.button, { backgroundColor: theme.accent }]}>
            <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
              {openId ? 'Continue workout' : todayTitle ? 'Start workout' : 'Start a workout anyway'}
            </ThemedText>
          </Pressable>
        </View>

        <ThemedText type="smallBold" themeColor="textMuted">
          WEEKLY PLAN
        </ThemedText>
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line, borderWidth: 1 }]}>
          {WEEKDAYS.map((d) => {
            const plan = week?.find((w) => w.weekday === d.weekday);
            return (
              <Link key={d.weekday} href={{ pathname: '/plan-day-edit', params: { weekday: d.weekday } }} asChild>
                <Pressable style={styles.row} accessibilityLabel={`Edit ${d.long}`}>
                  <ThemedText type="smallBold" style={styles.dayCol}>
                    {d.short}
                  </ThemedText>
                  <ThemedText type="small" style={styles.flex} themeColor={plan ? 'text' : 'textMuted'} numberOfLines={1}>
                    {plan ? plan.title : 'Rest'}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textMuted">
                    {plan ? `${plan.count} ${plan.count === 1 ? 'exercise' : 'exercises'}` : 'Add'}
                  </ThemedText>
                </Pressable>
              </Link>
            );
          })}
        </View>

        <ThemedText type="smallBold" themeColor="textMuted">
          HISTORY
        </ThemedText>
        {(history ?? []).length === 0 ? (
          <ThemedText type="small" themeColor="textMuted">
            No workouts yet. Plan your week above, then start today’s workout.
          </ThemedText>
        ) : (
          (history ?? []).map((h) => (
            <Link key={h.id} href={{ pathname: '/train/[id]' as never, params: { id: h.id } }} asChild>
              <Pressable style={styles.historyRow}>
                <View style={styles.flex}>
                  <ThemedText numberOfLines={1}>{h.title}</ThemedText>
                  <ThemedText type="small" themeColor="textMuted">
                    {dayLabel(h.date, today)}
                    {h.finishedAt ? '' : ' · in progress'}
                  </ThemedText>
                </View>
                <ThemedText type="small" themeColor="textMuted">
                  {h.sets} {h.sets === 1 ? 'set' : 'sets'}
                  {h.volume > 0 ? ` · ${Math.round(h.volume)} kg` : ''}
                </ThemedText>
              </Pressable>
            </Link>
          ))
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: BottomTabInset + Spacing.three },
  coachButton: { borderRadius: 16, padding: Spacing.three, gap: Spacing.half },
  coachTitle: { fontSize: 22, lineHeight: 28 },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  todayTitle: { fontSize: 22, lineHeight: 28, fontWeight: 700 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.one },
  dayCol: { width: 40 },
  flex: { flex: 1 },
  button: { marginTop: Spacing.two, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.one },
});
