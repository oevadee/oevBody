import { SymbolView } from 'expo-symbols';
import { useTheme } from 'oev-design-system';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type HostInstance,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useHeaderHeight } from 'expo-router/react-navigation';

import { CoachPlanPreview } from '@/components/coach-plan-preview';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { INTRO_STEPS, parseIntroAnswer, type CoachProfile, type CoachReply } from '@/features/coach/coach';
import { askCoach, coachConfigured } from '@/features/coach/client';
import { chatPadding } from '@/features/coach/chat-layout';
import { acceptCoachPlan, buildCoachRequest } from '@/features/coach/repo';
import { useKeyboardHeight } from '@/hooks/use-keyboard-height';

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
  const { colors } = useTheme();
  const scroll = useRef<ScrollViewInstance>(null);
  const root = useRef<HostInstance>(null);
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const headerHeight = useHeaderHeight();
  // Where this view sits on screen. On iOS the screen can run under the header and the tab bar,
  // so the chat pads itself by however much of each actually covers it.
  const [frame, setFrame] = useState({ top: 0, gapBelow: 0 });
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

  function send(answer: string = text) {
    if (phase !== 'asking' || !answer.trim()) return;
    const parsed = parseIntroAnswer(current.key, answer);
    const next: Bubble[] = [{ from: 'me', text: answer.trim() }];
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

  const pad = chatPadding({
    headerHeight,
    top: frame.top,
    gapBelow: frame.gapBelow,
    keyboard,
    bottomInset: insets.bottom,
    tabBar: BottomTabInset,
  });
  const inputPadding = pad.bottom + Spacing.two;
  const topPadding = pad.top + Spacing.three;
  const progress = phase === 'asking' ? step / INTRO_STEPS.length : 1;

  return (
    <View
      ref={root}
      style={styles.flex}
      onLayout={() =>
        root.current?.measureInWindow((_x, y, _w, h) =>
          setFrame({ top: y, gapBelow: Math.max(Dimensions.get('window').height - (y + h), 0) }),
        )
      }>
      <ScrollView
        ref={scroll}
        testID="coach-chat"
        style={styles.flex}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingTop: topPadding }]}
        onLayout={() => scroll.current?.scrollToEnd({ animated: true })}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
        {!coachConfigured() && (
          <ThemedText type="small" themeColor="danger">
            The coach isn’t connected on this build yet, so it can’t write a plan. See “AI coach” in the README.
          </ThemedText>
        )}
        {bubbles.map((b, i) => (
          <View
            key={i}
            style={[
              styles.bubble,
              b.from === 'coach' ? [styles.coach, { backgroundColor: colors.surface }] : [styles.me, { backgroundColor: colors.accent }],
            ]}>
            <ThemedText style={b.from === 'me' ? { color: colors.onAccent } : undefined}>{b.text}</ThemedText>
          </View>
        ))}
        {phase === 'asking' && current.chips && (
          <View style={styles.chips}>
            {current.chips.map((c) => (
              <Pressable key={c} onPress={() => send(c)} style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.line }]}>
                <ThemedText type="smallBold" themeColor="accentText">
                  {c}
                </ThemedText>
              </Pressable>
            ))}
          </View>
        )}
        {phase === 'planning' && <ActivityIndicator style={styles.coach} />}
        {phase === 'failed' && (
          <Pressable onPress={() => writePlan(answers as CoachProfile)} style={[styles.button, { backgroundColor: colors.accent }]}>
            <ThemedText type="smallBold" style={{ color: colors.onAccent }}>
              Try again
            </ThemedText>
          </Pressable>
        )}
        {phase === 'plan' && reply && (
          <>
            <CoachPlanPreview reply={reply} />
            <Pressable onPress={start} disabled={saving} style={[styles.button, { backgroundColor: colors.accent }]}>
              <ThemedText type="smallBold" style={{ color: colors.onAccent }}>
                Start training with this plan
              </ThemedText>
            </Pressable>
            <Pressable onPress={() => writePlan(answers as CoachProfile)} disabled={saving} style={styles.secondary}>
              <ThemedText type="small" themeColor="textMuted">
                Write a different plan
              </ThemedText>
            </Pressable>
          </>
        )}
      </ScrollView>
      {phase === 'asking' && (
        <View
          style={[
            styles.inputArea,
            {
              borderColor: colors.line,
              backgroundColor: colors.background,
              paddingBottom: inputPadding,
            },
          ]}>
          <View style={styles.progressRow}>
            <View style={[styles.progressTrack, { backgroundColor: colors.line }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${progress * 100}%`,
                    backgroundColor: colors.accent,
                  },
                ]}
              />
            </View>
            <ThemedText type="small" themeColor="textMuted">
              {step + 1} of {INTRO_STEPS.length}
            </ThemedText>
          </View>
          <View style={styles.inputBar}>
            <TextInput
              value={text}
              onChangeText={setText}
              onSubmitEditing={() => send()}
              placeholder={current.placeholder}
              placeholderTextColor={colors.textMuted}
              keyboardType={current.keyboard}
              returnKeyType="send"
              autoFocus
              style={[
                styles.input,
                {
                  color: colors.text,
                  backgroundColor: colors.surface,
                  borderColor: colors.line,
                  borderWidth: 1,
                },
              ]}
            />
            <Pressable
              onPress={() => send()}
              hitSlop={8}
              style={[styles.send, { backgroundColor: colors.accent }]}
              accessibilityLabel="Send">
              <SymbolView name="arrow.up" size={18} weight="bold" tintColor={colors.onAccent} />
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: Spacing.three,
    gap: Spacing.two,
    paddingBottom: Spacing.three,
  },
  bubble: {
    maxWidth: '85%',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  coach: { alignSelf: 'flex-start' },
  me: { alignSelf: 'flex-end' },
  button: {
    marginTop: Spacing.two,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondary: { alignItems: 'center', paddingVertical: Spacing.two },
  inputArea: {
    paddingHorizontal: 12,
    paddingTop: 10,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: 4,
  },
  progressTrack: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: 'center',
  },
  inputBar: { flexDirection: 'row', gap: Spacing.two, alignItems: 'center' },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
