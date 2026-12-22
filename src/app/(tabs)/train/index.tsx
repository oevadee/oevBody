import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useTheme } from 'oev-design-system';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CoachIntro } from '@/components/coach-intro';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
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

  if (profile === undefined) return <ThemedView style={styles.container} />;
  if (profile === null) {
    return (
      <ThemedView style={styles.container}>
        <Stack.Screen options={{ title: 'Meet your coach', headerLargeTitle: false }} />
        <CoachIntro />
      </ThemedView>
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

  const card = { backgroundColor: colors.surface, borderColor: colors.line };

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Pressable
          onPress={() => router.push('/coach')}
          style={[styles.coachButton, { backgroundColor: colors.accent }]}
          accessibilityLabel="Ask the AI coach">
          <View style={[styles.coachIcon, { backgroundColor: `${colors.onAccent}24` }]}>
            <SymbolView name="sparkles" size={24} tintColor={colors.onAccent} />
          </View>
          <View style={styles.flex}>
            <ThemedText style={[styles.coachTitle, { color: colors.onAccent }]}>Ask coach</ThemedText>
            <ThemedText style={[styles.coachSub, { color: colors.onAccent }]}>Change the plan or get next week’s weights</ThemedText>
          </View>
          <SymbolView name="chevron.right" size={16} weight="bold" tintColor={colors.onAccent} />
        </Pressable>

        <View style={[styles.card, card]}>
          <ThemedText themeColor="textMuted" style={styles.label}>
            TODAY · {weekdayName(weekday).toUpperCase()}
          </ThemedText>
          <ThemedText style={styles.todayTitle}>{todayTitle ?? 'Rest day'}</ThemedText>
          {(todayPlan ?? []).map((e, i) => (
            <View key={i} style={styles.exercise}>
              <View style={[styles.number, { backgroundColor: colors.line }]}>
                <ThemedText themeColor="accentText" style={styles.numberText}>
                  {i + 1}
                </ThemedText>
              </View>
              <ThemedText style={[styles.flex, styles.exerciseName]} numberOfLines={1}>
                {e.name}
              </ThemedText>
              <ThemedText themeColor="textMuted" style={styles.exerciseTarget}>
                {formatTarget(e)}
              </ThemedText>
            </View>
          ))}
          {!todayTitle && (
            <ThemedText type="small" themeColor="textMuted">
              Nothing planned. Rest up, or start a workout anyway.
            </ThemedText>
          )}
          <View style={styles.startRow}>
            <Pressable onPress={start} style={[styles.start, { backgroundColor: colors.accent }]}>
              <ThemedText style={[styles.startText, { color: colors.onAccent }]}>
                {openId ? 'Continue workout' : todayTitle ? 'Start workout' : 'Start a workout anyway'}
              </ThemedText>
            </Pressable>
            {formCheckExercise && (
              <Pressable
                onPress={formCheck}
                accessibilityLabel={`Check your ${formCheckExercise.name} form with the camera`}
                style={[styles.camera, { borderColor: colors.line, backgroundColor: colors.background }]}>
                <SymbolView name="video" size={22} tintColor={colors.accentText} />
              </Pressable>
            )}
          </View>
        </View>

        <ThemedText themeColor="textMuted" style={styles.label}>
          THIS WEEK
        </ThemedText>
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
                <ThemedText style={[styles.dayShort, { color: fg }]}>{d.short.slice(0, 1)}</ThemedText>
                <ThemedText style={[styles.dayTag, { color: fg }]} numberOfLines={1}>
                  {plan ? plan.title : 'Rest'}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>

        <ThemedText themeColor="textMuted" style={styles.label}>
          RECENT
        </ThemedText>
        {(history ?? []).length === 0 ? (
          <ThemedText type="small" themeColor="textMuted">
            No workouts yet. Start today’s workout above.
          </ThemedText>
        ) : (
          (history ?? []).map((h) => (
            <Pressable
              key={h.id}
              onPress={() => router.push({ pathname: '/train/[id]' as never, params: { id: h.id } })}
              style={[styles.history, card]}>
              <View style={styles.flex}>
                <ThemedText style={styles.historyTitle} numberOfLines={1}>
                  {h.title}
                </ThemedText>
                <ThemedText themeColor="textMuted" style={styles.historyWhen}>
                  {dayLabel(h.date, today)}
                  {h.finishedAt ? '' : ' · in progress'}
                </ThemedText>
              </View>
              <ThemedText style={styles.historyStats}>
                {h.sets} {h.sets === 1 ? 'set' : 'sets'}
                {h.volume > 0 ? ` · ${Math.round(h.volume).toLocaleString('en-US')} kg` : ''}
              </ThemedText>
            </Pressable>
          ))
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: 14, paddingBottom: BottomTabInset + Spacing.three },
  flex: { flex: 1 },
  coachButton: {
    borderRadius: 22,
    paddingVertical: 14,
    paddingHorizontal: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  coachIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  coachTitle: { fontSize: 18, lineHeight: 24, fontWeight: 800 },
  coachSub: { fontSize: 13, lineHeight: 18, fontWeight: 500 },
  card: { borderRadius: 22, borderWidth: 1, padding: Spacing.three, gap: 12 },
  label: { fontSize: 12, lineHeight: 16, fontWeight: 700, letterSpacing: 0.7 },
  todayTitle: { fontSize: 24, lineHeight: 30, fontWeight: 800 },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  number: { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  numberText: { fontSize: 12, lineHeight: 16, fontWeight: 700 },
  exerciseName: { fontSize: 14, lineHeight: 20, fontWeight: 500 },
  exerciseTarget: { fontSize: 13, lineHeight: 18 },
  startRow: { flexDirection: 'row', gap: 10, marginTop: Spacing.one },
  start: { flex: 1, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  startText: { fontSize: 16, lineHeight: 22, fontWeight: 700 },
  camera: { width: 48, height: 48, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, height: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 2 },
  dayShort: { fontSize: 12, lineHeight: 16, fontWeight: 700 },
  dayTag: { fontSize: 10, lineHeight: 13, fontWeight: 600 },
  history: {
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  historyTitle: { fontSize: 15, lineHeight: 20, fontWeight: 600 },
  historyWhen: { fontSize: 12, lineHeight: 16 },
  historyStats: { fontSize: 13, lineHeight: 18, fontWeight: 600 },
});
