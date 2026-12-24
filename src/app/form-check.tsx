import * as ImagePicker from 'expo-image-picker';
import { useKeepAwake } from 'expo-keep-awake';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Speech from 'expo-speech';
import { Glass, minTouch, palettes, radius, spacing, Text, ThemedInput } from 'oev-design-system/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { Label } from '@/components/label';
import { Tap } from '@/components/tap';
import { figures } from '@/constants/figures';
import { FAULT_CUES, INITIAL_SQUAT, repCue, stepSquat, type SquatState } from '@/features/form-check/squat';
import { parseSet } from '@/features/training/plan';
import { logSet } from '@/features/training/repo';
import { PoseCameraView, type PoseEventPayload } from '../../modules/pose-camera';

/** Neutral and always dark, so that no theme fights the picture. */
const colors = palettes.dark;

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
          skeletonColor={colors.accentText}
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

      {/* Its own provider, as only one inside the screen knows the header that lies over the camera. */}
      <SafeAreaProvider style={StyleSheet.absoluteFill} pointerEvents="box-none">
        <SafeAreaView style={styles.panels} pointerEvents="box-none">
          <Glass scheme="dark" style={[styles.panel, styles.top]}>
            <Text style={[figures.counter, styles.light]}>{squat.reps}</Text>
            <Text variant="caption" style={styles.light}>
              {squat.reps === 0 ? 'reps' : `reps · ${squat.goodReps} clean`}
            </Text>
            <Label style={styles.light}>{status}</Label>
          </Glass>

          <Glass scheme="dark" style={[styles.panel, styles.bottom]}>
            <View style={styles.row}>
              <CameraButton
                label={facing === 'front' ? 'Use back camera' : 'Use front camera'}
                onPress={() => setFacing((f) => (f === 'front' ? 'back' : 'front'))}
              />
              <CameraButton label="Reset" onPress={reset} />
            </View>
            {canLog && (
              <View style={styles.row}>
                <ThemedInput
                  value={weight}
                  onChangeText={setWeight}
                  keyboardType="decimal-pad"
                  placeholder="kg"
                  placeholderTextColor={colors.textMuted}
                  selectionColor={colors.accentText}
                  keyboardAppearance="dark"
                  selectTextOnFocus
                  style={styles.input}
                />
                <CameraButton
                  primary
                  label={`Log ${squat.reps} ${squat.reps === 1 ? 'rep' : 'reps'}`}
                  accessibilityLabel={`Log ${squat.reps} reps of ${exercise}`}
                  onPress={save}
                />
              </View>
            )}
            {error ? (
              <Text variant="caption" style={{ color: colors.danger }}>
                {error}
              </Text>
            ) : null}
          </Glass>
        </SafeAreaView>
      </SafeAreaProvider>
    </View>
  );
}

/** The shared Button takes the theme's colors, which in light mode would be dark words on a dark panel. */
function CameraButton(props: { label: string; accessibilityLabel?: string; primary?: boolean; onPress: () => void }) {
  const { label, accessibilityLabel = label, primary = false, onPress } = props;
  return (
    <Tap
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      style={[styles.button, { backgroundColor: primary ? colors.accent : colors.line }]}>
      <Label style={{ color: primary ? colors.onAccent : colors.text }}>{label}</Label>
    </Tap>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  panels: { flex: 1, justifyContent: 'space-between', padding: spacing.md },
  panel: { padding: spacing.md, borderRadius: radius.lg, borderCurve: 'continuous' },
  top: { alignItems: 'center', gap: spacing.xs },
  bottom: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  button: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    minHeight: minTouch,
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    minHeight: minTouch,
    color: colors.text,
    backgroundColor: colors.line,
  },
  light: { color: colors.text, textAlign: 'center' },
});
