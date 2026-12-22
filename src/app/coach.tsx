import { router } from 'expo-router';
import { useTheme } from 'oev-design-system';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { CoachPlanPreview } from '@/components/coach-plan-preview';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { profileLine, type CoachReply } from '@/features/coach/coach';
import { askCoach, coachConfigured } from '@/features/coach/client';
import { acceptCoachPlan, buildCoachRequest, resetCoachProfile, useCoachProfile } from '@/features/coach/repo';

/** Ask the coach to adjust the plan, review its answer, then replace the weekly plan with it. */
export default function CoachScreen() {
  const { colors } = useTheme();
  const profile = useCoachProfile();
  const [request, setRequest] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState<CoachReply | null>(null);

  async function ask() {
    if (!profile) return;
    setBusy(true);
    setError(null);
    setReply(null);
    try {
      setReply(await askCoach(await buildCoachRequest(profile, request)));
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
          acceptCoachPlan(profile, reply)
            .then(() => router.back())
            .catch((e) => Alert.alert('Couldn’t save plan', e instanceof Error ? e.message : String(e))),
      },
    ]);
  }

  function redoIntro() {
    Alert.alert('Update your details?', 'The coach will ask its intro questions again. Your plan and workouts stay until you accept a new plan.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Start intro', onPress: () => resetCoachProfile().then(() => router.back()) },
    ]);
  }

  if (!profile) return <ThemedView style={styles.container} />;

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}>
        {!coachConfigured() && (
          <ThemedText type="small" themeColor="danger">
            The coach isn’t connected on this build yet. See “AI coach” in the README.
          </ThemedText>
        )}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1 }]}>
          <ThemedText type="smallBold">{profile.goal}</ThemedText>
          <ThemedText type="small" themeColor="textMuted">
            {profileLine(profile)}
          </ThemedText>
          <Pressable onPress={redoIntro} hitSlop={8}>
            <ThemedText type="smallBold">Update my details</ThemedText>
          </Pressable>
        </View>

        <View style={styles.field}>
          <ThemedText type="smallBold">What should change?</ThemedText>
          <TextInput
            value={request}
            onChangeText={(t) => (setRequest(t), setError(null))}
            placeholder="e.g. More shoulders, my knee hurts on squats, only 45 min on Fridays. Leave empty for next week’s progression."
            placeholderTextColor={colors.textMuted}
            multiline
            style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1 }]}
          />
        </View>
        <ThemedText type="small" themeColor="textMuted">
          The coach also reads your current plan and the last 4 weeks of logged sets.
        </ThemedText>

        <Pressable onPress={ask} disabled={busy} style={[styles.button, { backgroundColor: colors.accent }]}>
          {busy ? (
            <ActivityIndicator color={colors.onAccent} />
          ) : (
            <ThemedText type="smallBold" style={{ color: colors.onAccent }}>
              {reply ? 'Ask again' : 'Ask coach'}
            </ThemedText>
          )}
        </Pressable>
        {error && (
          <ThemedText type="small" themeColor="danger">
            {error}
          </ThemedText>
        )}

        {reply && (
          <>
            {reply.summary ? <ThemedText>{reply.summary}</ThemedText> : null}
            <CoachPlanPreview reply={reply} />
            <Pressable onPress={accept} style={[styles.button, { backgroundColor: colors.accent }]}>
              <ThemedText type="smallBold" style={{ color: colors.onAccent }}>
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
  input: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, minHeight: 88, textAlignVertical: 'top' },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.one },
  button: { borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
});
