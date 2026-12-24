import { router } from 'expo-router';
import { Button, Screen, spacing, Text, useTheme } from 'oev-design-system/native';
import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { Input } from '@/components/input';
import { Label } from '@/components/label';
import { CoachPlanPreview } from '@/components/coach-plan-preview';
import { SignInHint } from '@/components/sign-in-hint';
import { profileLine, type CoachReply } from '@/features/coach/coach';
import { askCoach } from '@/features/coach/client';
import { acceptCoachPlan, buildCoachRequest, resetCoachProfile, useCoachProfile } from '@/features/coach/repo';
import { alertFailed } from '@/lib/alert-failed';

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
            .catch((e) => alertFailed('Couldn’t save plan', e)),
      },
    ]);
  }

  function startIntro() {
    resetCoachProfile()
      .then(() => router.back())
      .catch((e) => alertFailed('Couldn’t start intro', e));
  }

  function redoIntro() {
    Alert.alert(
      'Update your details?',
      'The coach will ask its intro questions again. Your plan and workouts stay until you accept a new plan.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Start intro', onPress: startIntro },
      ],
    );
  }

  if (!profile) {
    return (
      <Screen>
        <ActivityIndicator color={colors.textMuted} accessibilityLabel="Loading your coach" style={styles.fill} />
      </Screen>
    );
  }

  return (
    <Screen scroll style={styles.content}>
      <SignInHint what="The coach" />
      <Card>
        <View>
          <Text variant="heading">{profile.goal}</Text>
          <Text variant="caption" color="textMuted">
            {profileLine(profile)}
          </Text>
        </View>
        <Button label="Update my details" variant="quiet" onPress={redoIntro} style={styles.details} />
      </Card>

      <View style={styles.field}>
        <Label>What should change?</Label>
        <Input
          value={request}
          onChangeText={(t) => (setRequest(t), setError(null))}
          placeholder="e.g. More shoulders, my knee hurts on squats, only 45 min on Fridays. Leave empty for next week’s progression."
          accessibilityLabel="What should change?"
          multiline
          style={styles.input}
        />
        <Text variant="caption" color="textMuted">
          The coach also reads your current plan and the last 4 weeks of logged sets.
        </Text>
      </View>

      <Button label={reply ? 'Ask again' : 'Ask coach'} variant={reply ? 'secondary' : 'primary'} onPress={ask} loading={busy} />
      {error && (
        <Text variant="caption" color="danger" accessibilityRole="alert">
          {error}
        </Text>
      )}

      {reply && (
        <>
          {reply.summary ? <Text>{reply.summary}</Text> : null}
          <CoachPlanPreview reply={reply} />
          <Button label="Use this plan" onPress={accept} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  field: { gap: spacing.xs },
  input: { minHeight: 88, textAlignVertical: 'top' },
  fill: { flex: 1 },
  // The label lines up with the text above it.
  details: { alignSelf: 'flex-start', paddingHorizontal: 0 },
});
