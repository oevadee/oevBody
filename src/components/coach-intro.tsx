import { SymbolView } from 'expo-symbols';
import { Button, Chip, minTouch, radius, spacing, Text, useTheme } from 'oev-design-system/native';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type HostInstance,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useHeaderHeight } from 'expo-router/react-navigation';

import { Input } from '@/components/input';
import { CoachPlanPreview } from '@/components/coach-plan-preview';
import { BottomTabInset } from '@/constants/layout';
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
  const inputPadding = pad.bottom + spacing.sm;
  const topPadding = pad.top + spacing.md;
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
          <Text variant="caption" color="danger">
            The coach isn’t connected on this build yet, so it can’t write a plan. See “AI coach” in the README.
          </Text>
        )}
        {bubbles.map((b, i) => (
          <View
            key={i}
            style={[
              styles.bubble,
              b.from === 'coach' ? [styles.coach, { backgroundColor: colors.surface }] : [styles.me, { backgroundColor: colors.accent }],
            ]}>
            <Text color={b.from === 'me' ? 'onAccent' : 'text'}>{b.text}</Text>
          </View>
        ))}
        {phase === 'asking' && current.chips && (
          <View style={styles.chips}>
            {current.chips.map((c) => (
              <Chip key={c} label={c} onPress={() => send(c)} />
            ))}
          </View>
        )}
        {phase === 'planning' && <ActivityIndicator color={colors.accentText} style={styles.coach} />}
        {phase === 'failed' && <Button label="Try again" onPress={() => writePlan(answers as CoachProfile)} />}
        {phase === 'plan' && reply && (
          <>
            <CoachPlanPreview reply={reply} />
            <Button label="Start training with this plan" onPress={start} disabled={saving} />
            <Button label="Write a different plan" variant="quiet" onPress={() => writePlan(answers as CoachProfile)} disabled={saving} />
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
            <Text variant="caption" color="textMuted">
              {step + 1} of {INTRO_STEPS.length}
            </Text>
          </View>
          <View style={styles.inputBar}>
            <Input
              value={text}
              onChangeText={setText}
              onSubmitEditing={() => send()}
              placeholder={current.placeholder}
              keyboardType={current.keyboard}
              returnKeyType="send"
              autoFocus
              style={styles.input}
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
  content: { padding: spacing.md, gap: spacing.sm },
  bubble: { maxWidth: '85%', borderRadius: radius.lg, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  coach: { alignSelf: 'flex-start' },
  me: { alignSelf: 'flex-end' },
  inputArea: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xs },
  progressTrack: { flex: 1, height: 4, borderRadius: radius.full, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: radius.full },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  inputBar: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  input: { flex: 1, borderRadius: radius.full },
  send: { width: minTouch, height: minTouch, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
});
