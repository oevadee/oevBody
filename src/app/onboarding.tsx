import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { Button, minTouch, radius, Screen, spacing, Text, ThemedInput, useTheme } from 'oev-design-system/native';
import { useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

import { Label } from '@/components/label';
import { markOnboardingSeen } from '@/features/onboarding/store';
import { saveDailyTarget, useDailyTarget } from '@/features/targets/store';
import { parseTargetForm, targetToForm, type MacroKey, type TargetForm } from '@/features/targets/targets';
import { alertFailed } from '@/lib/alert-failed';

const PAGES = [
  { title: 'Welcome to oevBody', body: 'Track what you eat and how you train, in one simple app.' },
  {
    title: 'Log meals in seconds',
    body: 'Each meal is a tile on Today. Tap it to search 25,000 Polish foods and your own recipes, or snap a photo and let AI estimate it.',
  },
  {
    title: 'Train with an AI coach',
    body: 'Answer a few questions and the coach writes your weekly plan. Log every set, and check your squat form with the camera.',
  },
  { title: 'Set your daily targets', body: 'Today tracks these. Not sure yet? Leave them empty and set them later.' },
] as const;

const FIELDS: { key: MacroKey; label: string; unit: string }[] = [
  { key: 'kcal', label: 'Calories', unit: 'kcal' },
  { key: 'proteinG', label: 'Protein', unit: 'g' },
  { key: 'carbsG', label: 'Carbs', unit: 'g' },
  { key: 'fatG', label: 'Fat', unit: 'g' },
];

/** First-launch walkthrough: four swipeable pages, ending with optional daily targets. */
export default function OnboardingScreen() {
  const current = useDailyTarget();
  return <Onboarding key={current?.id ?? 'new'} initial={targetToForm(current)} />;
}

function Onboarding({ initial }: { initial: TargetForm }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const pager = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState(0);
  const [form, setForm] = useState<TargetForm>(initial);
  const last = page === PAGES.length - 1;

  const goTo = (i: number) => {
    pager.current?.scrollTo({ x: i * width, animated: true });
    setPage(i);
  };
  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => setPage(Math.round(e.nativeEvent.contentOffset.x / width));

  const close = () => {
    markOnboardingSeen();
    router.back();
  };

  async function finish() {
    const empty = FIELDS.every((f) => form[f.key].trim() === '');
    if (!empty) {
      const parsed = parseTargetForm(form);
      if (!parsed.ok) {
        Alert.alert('Check your targets', Object.values(parsed.errors).filter(Boolean).join('\n'));
        return;
      }
      try {
        await saveDailyTarget(parsed.value);
      } catch (e) {
        alertFailed('Couldn’t save targets', e);
        return;
      }
    }
    close();
  }

  return (
    <Screen padded={false} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <View style={styles.top}>
          {!last && <Button label="Skip" accessibilityLabel="Skip the intro" variant="quiet" onPress={close} />}
        </View>

        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onMomentumScrollEnd={onScrollEnd}
          style={styles.flex}>
          {PAGES.map((p, i) => (
            <ScrollView key={p.title} style={{ width }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
              <View style={styles.art}>
                {i === 0 && <Logo />}
                {i === 1 && <DietArt />}
                {i === 2 && <TrainArt />}
                {i === 3 && (
                  <View style={styles.fields}>
                    {FIELDS.map((f) => (
                      <View key={f.key} style={[styles.field, { backgroundColor: colors.surface }]}>
                        <Text style={styles.fieldLabel}>{f.label}</Text>
                        <ThemedInput
                          value={form[f.key]}
                          onChangeText={(t) => setForm((prev) => ({ ...prev, [f.key]: t }))}
                          keyboardType="decimal-pad"
                          placeholder="—"
                          selectTextOnFocus
                          accessibilityLabel={`${f.label} in ${f.unit}`}
                          style={styles.fieldInput}
                        />
                        <Text variant="caption" color="textMuted" style={styles.fieldUnit}>
                          {f.unit}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
              <Text variant="title">{p.title}</Text>
              <Text color="textMuted">{p.body}</Text>
            </ScrollView>
          ))}
        </ScrollView>

        <View style={styles.bottom}>
          <View style={styles.dots} accessibilityLabel={`Page ${page + 1} of ${PAGES.length}`}>
            {PAGES.map((p, i) => (
              <View
                key={p.title}
                style={[styles.dot, { backgroundColor: i === page ? colors.accentText : colors.line, width: i === page ? 24 : 8 }]}
              />
            ))}
          </View>
          <Button label={page === 0 ? 'Get started' : last ? 'Start using oevBody' : 'Next'} large onPress={last ? finish : () => goTo(page + 1)} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

/** The app icon: purple heart with a pulse line. */
function Logo() {
  return <Image source={require('@/assets/icons/ultraviolet-dark.png')} style={styles.logo} accessibilityLabel="oevBody logo" />;
}

function MiniTile({ name, kcal, fill }: { name: string; kcal: string; fill: number }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.miniTile, { backgroundColor: colors.surface }]}>
      <Label>{name}</Label>
      <Text variant="heading">{kcal}</Text>
      <View style={[styles.miniTrack, { backgroundColor: colors.line }]}>
        <View style={[styles.miniFill, { width: `${fill * 100}%`, backgroundColor: colors.accentText }]} />
      </View>
    </View>
  );
}

function DietArt() {
  return (
    <View style={styles.miniGrid}>
      <MiniTile name="Breakfast" kcal="520" fill={0.7} />
      <MiniTile name="Lunch" kcal="730" fill={0.9} />
      <MiniTile name="Dinner" kcal="—" fill={0} />
      <MiniTile name="Snacks" kcal="170" fill={0.3} />
    </View>
  );
}

function Feature({ icon, text }: { icon: SFSymbol; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.feature, { backgroundColor: colors.surface }]}>
      <SymbolView name={icon} size={22} tintColor={colors.accentText} />
      <Text style={styles.featureText}>{text}</Text>
    </View>
  );
}

function TrainArt() {
  return (
    <View style={styles.features}>
      <Feature icon="sparkles" text="A weekly plan written for you" />
      <Feature icon="list.bullet.clipboard" text="Log sets, reps and weights" />
      <Feature icon="video" text="Camera form check for squats" />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { height: minTouch, paddingHorizontal: spacing.sm, alignItems: 'flex-end', justifyContent: 'center' },
  page: { paddingHorizontal: spacing.lg, gap: spacing.sm, flexGrow: 1 },
  art: { height: 340, alignItems: 'center', justifyContent: 'center' },
  bottom: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, paddingTop: spacing.sm, gap: spacing.md },
  dots: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'center' },
  dot: { height: 8, borderRadius: radius.full },
  // iOS rounds app icons by about a quarter of their size.
  logo: { width: 180, height: 180, borderRadius: 44 },
  miniGrid: { width: 280, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  miniTile: { width: 136, height: 120, borderRadius: radius.lg, padding: spacing.md, justifyContent: 'space-between' },
  miniTrack: { height: 6, borderRadius: radius.full, overflow: 'hidden' },
  miniFill: { height: '100%', borderRadius: radius.full },
  features: { width: '100%', gap: spacing.sm },
  feature: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.lg, padding: spacing.md },
  featureText: { flex: 1, fontWeight: '600' },
  fields: { width: '100%', gap: spacing.sm },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 56,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
  },
  fieldLabel: { flex: 1, fontWeight: '600' },
  fieldInput: { minWidth: 70, minHeight: minTouch, textAlign: 'right', fontWeight: '700' },
  fieldUnit: { width: 34 },
});
