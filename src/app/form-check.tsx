import * as ImagePicker from 'expo-image-picker';
import { useKeepAwake } from 'expo-keep-awake';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Speech from 'expo-speech';
import { minTouch, paletteFor, palettes, radius, spacing, Text, ThemedInput, useTheme } from 'oev-design-system/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Label } from '@/components/label';
import { figures } from '@/constants/figures';
import { FAULT_CUES, INITIAL_SQUAT, repCue, stepSquat, type SquatState } from '@/features/form-check/squat';
import { parseSet } from '@/features/training/plan';
import { logSet } from '@/features/training/repo';
import { PoseCameraView, type PoseEventPayload } from '../../modules/pose-camera';

function say(text: string) {
  Speech.stop();
  Speech.speak(text, { language: 'en-US', rate: 1.05 });
}

/**
 * Modal: squat in front of the camera. Counts reps on-device (Apple Vision pose),
 * says each rep and the main thing to fix, then logs the set to the workout.
 */
export default function FormCheckScreen() {
  useKeepAwake();
  // The camera view is always dark, so use the dark version of the chosen theme.
  const cam = paletteFor(useTheme().accentTheme, 'dark');
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ sessionId?: string; exercise?: string; weight?: string }>();
  const sessionId = Number(params.sessionId);
  const exercise = params.exercise ?? 'Squat';

  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const [squat, setSquat] = useState<SquatState>(INITIAL_SQUAT);
  const [status, setStatus] = useState('Stand so your whole body is in view, side-on is best.');
  const [weight, setWeight] = useState(params.weight ?? '');
  const [error, setError] = useState<string | null>(null);
  // Pose events come ~15 times a second; keep the counter in a ref so each one sees the latest state.
  const state = useRef(INITIAL_SQUAT);

  useEffect(() => {
    ImagePicker.requestCameraPermissionsAsync().then((p) => setAllowed(p.granted));
    return () => {
      Speech.stop();
    };
  }, []);

  const onPose = useCallback((e: { nativeEvent: PoseEventPayload }) => {
    const { state: next, event } = stepSquat(state.current, e.nativeEvent.joints);
    state.current = next;
    if (event?.type === 'rep') {
      const cue = repCue(event.count, event.rep);
      say(cue);
      setStatus(event.rep.faults.length === 0 ? 'Good rep' : event.rep.faults.map((f) => FAULT_CUES[f]).join(' · '));
      setSquat(next);
    } else if (event?.type === 'lost') {
      say('Step back so I can see your legs');
      setStatus('Step back so hips, knees and ankles are in view.');
    } else if (event?.type === 'found') {
      setStatus('Got you. Start squatting.');
    }
  }, []);

  function reset() {
    state.current = INITIAL_SQUAT;
    setSquat(INITIAL_SQUAT);
    setStatus('Counter reset.');
  }

  async function save() {
    const parsed = parseSet(String(squat.reps), weight);
    if (!parsed.ok || squat.reps === 0) {
      setError(squat.reps === 0 ? 'No reps counted yet.' : parsed.ok ? null : parsed.error);
      return;
    }
    await logSet(sessionId, exercise, { reps: parsed.reps, weightKg: parsed.weightKg });
    router.back();
  }

  const canLog = Number.isFinite(sessionId) && sessionId > 0;

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: `Form check · ${exercise}` }} />
      {allowed ? (
        <PoseCameraView
          style={StyleSheet.absoluteFill}
          active
          facing={facing}
          onPose={onPose}
          onCameraError={(e) => Alert.alert('Camera', e.nativeEvent.message)}
        />
      ) : (
        <View style={styles.center}>
          <Text variant="caption" style={styles.light}>
            {allowed === false ? 'Camera access is off. Turn it on for oevBody in Settings to use form check.' : 'Starting camera…'}
          </Text>
        </View>
      )}

      <View style={[styles.top, styles.panel]}>
        <Text style={[figures.counter, styles.light]}>{squat.reps}</Text>
        <Text variant="caption" style={styles.light}>
          {squat.reps === 0 ? 'reps' : `reps · ${squat.goodReps} clean`}
        </Text>
        <Label style={styles.light}>{status}</Label>
      </View>

      <View style={[styles.bottom, styles.panel, { paddingBottom: insets.bottom + spacing.md }]}>
        <View style={styles.row}>
          <Pressable onPress={() => setFacing((f) => (f === 'front' ? 'back' : 'front'))} style={styles.chip} hitSlop={8}>
            <Label style={styles.light}>{facing === 'front' ? 'Use back camera' : 'Use front camera'}</Label>
          </Pressable>
          <Pressable onPress={reset} style={styles.chip} hitSlop={8}>
            <Label style={styles.light}>Reset</Label>
          </Pressable>
        </View>
        {canLog && (
          <View style={styles.row}>
            <ThemedInput
              value={weight}
              onChangeText={setWeight}
              keyboardType="decimal-pad"
              placeholder="kg"
              placeholderTextColor={palettes.dark.textMuted}
              selectTextOnFocus
              style={styles.input}
            />
            <Pressable
              onPress={save}
              style={[styles.chip, { backgroundColor: cam.accent }]}
              accessibilityLabel={`Log ${squat.reps} reps of ${exercise}`}>
              <Label style={{ color: cam.onAccent }}>
                Log {squat.reps} {squat.reps === 1 ? 'rep' : 'reps'}
              </Label>
            </Pressable>
          </View>
        )}
        {error ? (
          <Text variant="caption" style={{ color: cam.danger }}>
            {error}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  panel: { position: 'absolute', left: 0, right: 0, padding: spacing.md, gap: spacing.xs, backgroundColor: 'rgba(0,0,0,0.55)' },
  top: { top: 0, alignItems: 'center' },
  bottom: { bottom: 0, gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chip: {
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: minTouch,
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  input: {
    flex: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    minHeight: minTouch,
    color: '#fff',
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  light: { color: '#fff', textAlign: 'center' },
});
