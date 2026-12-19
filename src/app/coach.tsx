import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { validateProfile, type CoachProfile, type CoachReply } from '@/features/coach/coach';
import { askCoach, coachConfigured } from '@/features/coach/client';
import { acceptCoachPlan, buildCoachRequest, lastProfile } from '@/features/coach/repo';
import { formatTarget, weekdayName } from '@/features/training/plan';
import { useTheme } from '@/hooks/use-theme';

/** Ask the AI coach for a new weekly plan, review it, then replace the plan with it. */
export default function CoachScreen() {
  const theme = useTheme();
  const [profile, setProfile] = useState<CoachProfile | null>(null);
  const [days, setDays] = useState('3');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState<CoachReply | null>(null);

  useEffect(() => {
    lastProfile().then((p) => {
      setProfile(p);
      setDays(String(p.daysPerWeek));
    });
  }, []);

  const inputStyle = [styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }];

  function edit(patch: Partial<CoachProfile>) {
    setProfile((p) => (p ? { ...p, ...patch } : p));
    setError(null);
  }

  async function ask() {
    if (!profile) return;
    const p = { ...profile, daysPerWeek: Number(days) };
    const invalid = validateProfile(p);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    setError(null);
    setReply(null);
    try {
      setReply(await askCoach(await buildCoachRequest(p)));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function accept() {
    if (!profile || !reply) return;
    Alert.alert('Replace your weekly plan?', 'Your logged workouts are kept.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Use this plan',
        onPress: () =>
          acceptCoachPlan({ ...profile, daysPerWeek: Number(days) }, reply)
            .then(() => router.back())
            .catch((e) => Alert.alert('Couldn’t save plan', e instanceof Error ? e.message : String(e))),
      },
    ]);
  }

  if (!profile) return <ThemedView style={styles.container} />;

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        {!coachConfigured() && (
          <ThemedText type="small" style={styles.error}>
            The coach isn’t set up on this build yet. See “AI coach” in the README.
          </ThemedText>
        )}
        <View style={styles.field}>
          <ThemedText type="smallBold">Your goal</ThemedText>
          <TextInput
            value={profile.goal}
            onChangeText={(goal) => edit({ goal })}
            placeholder="e.g. Build muscle, bench 100 kg by summer"
            placeholderTextColor={theme.textSecondary}
            multiline
            style={[inputStyle, styles.multiline]}
          />
        </View>
        <View style={styles.field}>
          <ThemedText type="smallBold">Training days per week</ThemedText>
          <TextInput value={days} onChangeText={(t) => (setDays(t), setError(null))} keyboardType="number-pad" selectTextOnFocus style={inputStyle} />
        </View>
        <View style={styles.field}>
          <ThemedText type="smallBold">Notes</ThemedText>
          <TextInput
            value={profile.notes}
            onChangeText={(notes) => edit({ notes })}
            placeholder="Injuries, equipment, time per session…"
            placeholderTextColor={theme.textSecondary}
            multiline
            style={[inputStyle, styles.multiline]}
          />
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          The coach reads your current plan and the last 4 weeks of logged sets.
        </ThemedText>

        <Pressable onPress={ask} disabled={busy} style={[styles.button, { backgroundColor: theme.text }]}>
          {busy ? (
            <ActivityIndicator color={theme.background} />
          ) : (
            <ThemedText type="smallBold" style={{ color: theme.background }}>
              {reply ? 'Ask again' : 'Ask coach for a plan'}
            </ThemedText>
          )}
        </Pressable>
        {error && (
          <ThemedText type="small" style={styles.error}>
            {error}
          </ThemedText>
        )}

        {reply && (
          <>
            {reply.summary ? <ThemedText>{reply.summary}</ThemedText> : null}
            {reply.days.map((d) => (
              <View key={d.weekday} style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText type="smallBold" themeColor="textSecondary">
                  {weekdayName(d.weekday).toUpperCase()} · {d.title}
                </ThemedText>
                {d.exercises.map((e, i) => (
                  <View key={i} style={styles.row}>
                    <ThemedText type="small" style={styles.flex} numberOfLines={1}>
                      {e.name}
                    </ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {formatTarget(e)}
                    </ThemedText>
                  </View>
                ))}
              </View>
            ))}
            <Pressable onPress={accept} style={[styles.button, { backgroundColor: theme.text }]}>
              <ThemedText type="smallBold" style={{ color: theme.background }}>
                Use this plan
              </ThemedText>
            </Pressable>
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.six },
  field: { gap: Spacing.one },
  input: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  multiline: { minHeight: 64, textAlignVertical: 'top' },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.one },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
  button: { borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  error: { color: '#d33' },
});
