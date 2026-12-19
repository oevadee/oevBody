import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Link, router } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { userDb } from '@/db/user/client';
import { planDay, planExercise, setLog, workoutSession } from '@/db/user/schema';
import { formatTarget, WEEKDAYS, weekdayName, weekdayOf } from '@/features/training/plan';
import { startWorkout } from '@/features/training/repo';
import { useTheme } from '@/hooks/use-theme';
import { dayKey, dayLabel } from '@/lib/date';

/** Today's planned workout, the weekly plan and past workouts. */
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

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold" themeColor="textSecondary">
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
              <ThemedText type="small" themeColor="textSecondary">
                {formatTarget(e)}
              </ThemedText>
            </View>
          ))}
          <Pressable onPress={start} style={[styles.button, { backgroundColor: theme.text }]}>
            <ThemedText type="smallBold" style={{ color: theme.background }}>
              {openId ? 'Continue workout' : todayTitle ? 'Start workout' : 'Start a workout anyway'}
            </ThemedText>
          </Pressable>
        </View>

        <View style={styles.sectionHeader}>
          <ThemedText type="smallBold" themeColor="textSecondary" style={styles.flex}>
            WEEKLY PLAN
          </ThemedText>
          <Link href="/coach" asChild>
            <Pressable hitSlop={8} accessibilityLabel="Ask the AI coach for a plan">
              <ThemedText type="smallBold">Ask coach</ThemedText>
            </Pressable>
          </Link>
        </View>
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          {WEEKDAYS.map((d) => {
            const plan = week?.find((w) => w.weekday === d.weekday);
            return (
              <Link key={d.weekday} href={{ pathname: '/plan-day-edit', params: { weekday: d.weekday } }} asChild>
                <Pressable style={styles.row} accessibilityLabel={`Edit ${d.long}`}>
                  <ThemedText type="smallBold" style={styles.dayCol}>
                    {d.short}
                  </ThemedText>
                  <ThemedText type="small" style={styles.flex} themeColor={plan ? 'text' : 'textSecondary'} numberOfLines={1}>
                    {plan ? plan.title : 'Rest'}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {plan ? `${plan.count} ${plan.count === 1 ? 'exercise' : 'exercises'}` : 'Add'}
                  </ThemedText>
                </Pressable>
              </Link>
            );
          })}
        </View>

        <ThemedText type="smallBold" themeColor="textSecondary">
          HISTORY
        </ThemedText>
        {(history ?? []).length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            No workouts yet. Plan your week above, then start today’s workout.
          </ThemedText>
        ) : (
          (history ?? []).map((h) => (
            <Link key={h.id} href={{ pathname: '/train/[id]' as never, params: { id: h.id } }} asChild>
              <Pressable style={styles.historyRow}>
                <View style={styles.flex}>
                  <ThemedText numberOfLines={1}>{h.title}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {dayLabel(h.date, today)}
                    {h.finishedAt ? '' : ' · in progress'}
                  </ThemedText>
                </View>
                <ThemedText type="small" themeColor="textSecondary">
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
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  todayTitle: { fontSize: 22, lineHeight: 28, fontWeight: 700 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.one },
  sectionHeader: { flexDirection: 'row', alignItems: 'center' },
  dayCol: { width: 40 },
  flex: { flex: 1 },
  button: { marginTop: Spacing.two, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.one },
});
