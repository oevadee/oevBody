import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';

import { CoachPlanPreview } from '@/components/coach-plan-preview';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { INTRO_STEPS, parseIntroAnswer, type CoachProfile, type CoachReply } from '@/features/coach/coach';
import { askCoach, coachConfigured } from '@/features/coach/client';
import { acceptCoachPlan, buildCoachRequest } from '@/features/coach/repo';
import { useTheme } from '@/hooks/use-theme';

interface Bubble {
  from: 'coach' | 'me';
  text: string;
}

type Phase = 'asking' | 'planning' | 'plan' | 'failed';

/**
 * First thing on the Train tab: a short chat where the coach asks about Adi,
 * then writes the first weekly plan. Accepting it shows the normal training view.
 */
export function CoachIntro() {
  const theme = useTheme();
  const scroll = useRef<ScrollViewInstance>(null);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<CoachProfile>>({});
  const [bubbles, setBubbles] = useState<Bubble[]>([{ from: 'coach', text: INTRO_STEPS[0].question }]);
  const [text, setText] = useState('');
  const [phase, setPhase] = useState<Phase>('asking');
  const [reply, setReply] = useState<CoachReply | null>(null);
  const [saving, setSaving] = useState(false);

  const current = INTRO_STEPS[step];

  async function writePlan(profile: CoachProfile) {
    setPhase('planning');
    try {
      const r = await askCoach(await buildCoachRequest(profile));
      setReply(r);
      setBubbles((b) => [...b, { from: 'coach', text: r.summary || 'Here’s your week.' }]);
      setPhase('plan');
    } catch (e) {
      setBubbles((b) => [...b, { from: 'coach', text: e instanceof Error ? e.message : String(e) }]);
      setPhase('failed');
    }
  }

  function send() {
    if (phase !== 'asking' || !text.trim()) return;
    const parsed = parseIntroAnswer(current.key, text);
    const next: Bubble[] = [{ from: 'me', text: text.trim() }];
    setText('');
    if (!parsed.ok) {
      setBubbles((b) => [...b, ...next, { from: 'coach', text: parsed.error }]);
      return;
    }
    const nextAnswers = { ...answers, [current.key]: parsed.value };
    setAnswers(nextAnswers);
    if (step + 1 < INTRO_STEPS.length) {
      setStep(step + 1);
      setBubbles((b) => [...b, ...next, { from: 'coach', text: INTRO_STEPS[step + 1].question }]);
    } else {
      setBubbles((b) => [...b, ...next, { from: 'coach', text: 'Thanks! Writing your plan now…' }]);
      writePlan(nextAnswers as CoachProfile);
    }
  }

  async function start() {
    if (!reply) return;
    setSaving(true);
    try {
      await acceptCoachPlan(answers as CoachProfile, reply); // the Train tab switches to the training view
    } catch (e) {
      setSaving(false);
      Alert.alert('Couldn’t save plan', e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.flex} keyboardVerticalOffset={100}>
      <ScrollView
        ref={scroll}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
        {!coachConfigured() && (
          <ThemedText type="small" style={styles.error}>
            The coach isn’t connected on this build yet, so it can’t write a plan. See “AI coach” in the README.
          </ThemedText>
        )}
        {bubbles.map((b, i) => (
          <View
            key={i}
            style={[
              styles.bubble,
              b.from === 'coach' ? [styles.coach, { backgroundColor: theme.backgroundElement }] : [styles.me, { backgroundColor: theme.text }],
            ]}>
            <ThemedText style={b.from === 'me' ? { color: theme.background } : undefined}>{b.text}</ThemedText>
          </View>
        ))}
        {phase === 'planning' && <ActivityIndicator style={styles.coach} />}
        {phase === 'failed' && (
          <Pressable onPress={() => writePlan(answers as CoachProfile)} style={[styles.button, { backgroundColor: theme.text }]}>
            <ThemedText type="smallBold" style={{ color: theme.background }}>
              Try again
            </ThemedText>
          </Pressable>
        )}
        {phase === 'plan' && reply && (
          <>
            <CoachPlanPreview reply={reply} />
            <Pressable onPress={start} disabled={saving} style={[styles.button, { backgroundColor: theme.text }]}>
              <ThemedText type="smallBold" style={{ color: theme.background }}>
                Start training with this plan
              </ThemedText>
            </Pressable>
            <Pressable onPress={() => writePlan(answers as CoachProfile)} disabled={saving} style={styles.secondary}>
              <ThemedText type="small" themeColor="textSecondary">
                Write a different plan
              </ThemedText>
            </Pressable>
          </>
        )}
      </ScrollView>
      {phase === 'asking' && (
        <View style={[styles.inputBar, { borderColor: theme.backgroundSelected }]}>
          <TextInput
            value={text}
            onChangeText={setText}
            onSubmitEditing={send}
            placeholder={current.placeholder}
            placeholderTextColor={theme.textSecondary}
            keyboardType={current.keyboard}
            returnKeyType="send"
            autoFocus
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />
          <Pressable onPress={send} hitSlop={8} style={[styles.send, { backgroundColor: theme.text }]} accessibilityLabel="Send">
            <ThemedText type="smallBold" style={{ color: theme.background }}>
              Send
            </ThemedText>
          </Pressable>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.two, paddingBottom: Spacing.three },
  bubble: { maxWidth: '85%', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  coach: { alignSelf: 'flex-start' },
  me: { alignSelf: 'flex-end' },
  error: { color: '#d33' },
  button: { marginTop: Spacing.two, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  secondary: { alignItems: 'center', paddingVertical: Spacing.two },
  inputBar: {
    flexDirection: 'row',
    gap: Spacing.two,
    padding: Spacing.two,
    paddingBottom: BottomTabInset + Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  input: { flex: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16 },
  send: { borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10 },
});
