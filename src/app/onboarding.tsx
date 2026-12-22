import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useTheme } from 'oev-design-system';
import { useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { markOnboardingSeen } from '@/features/onboarding/store';
import { saveDailyTarget, useDailyTarget } from '@/features/targets/store';
import { parseTargetForm, targetToForm, type MacroKey, type TargetForm } from '@/features/targets/targets';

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
        Alert.alert('Couldn’t save targets', e instanceof Error ? e.message : String(e));
        return;
      }
    }
    close();
  }

  return (
    <ThemedView style={styles.flex}>
      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView behavior="padding" style={styles.flex}>
          <View style={styles.top}>
            {!last && (
              <Pressable onPress={close} hitSlop={12} accessibilityLabel="Skip the intro">
                <ThemedText type="smallBold" themeColor="textMuted">
                  Skip
                </ThemedText>
              </Pressable>
            )}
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
                        <View key={f.key} style={[styles.field, { backgroundColor: colors.surface, borderColor: colors.line }]}>
                          <ThemedText style={styles.fieldLabel}>{f.label}</ThemedText>
                          <TextInput
                            value={form[f.key]}
                            onChangeText={(t) => setForm((prev) => ({ ...prev, [f.key]: t }))}
                            keyboardType="decimal-pad"
                            placeholder="—"
                            placeholderTextColor={colors.textMuted}
                            selectTextOnFocus
                            accessibilityLabel={`${f.label} in ${f.unit}`}
                            style={[styles.fieldInput, { color: colors.text }]}
                          />
                          <ThemedText themeColor="textMuted" style={styles.fieldUnit}>
                            {f.unit}
                          </ThemedText>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
                <ThemedText style={styles.title}>{p.title}</ThemedText>
                <ThemedText themeColor="textMuted" style={styles.body}>
                  {p.body}
                </ThemedText>
              </ScrollView>
            ))}
          </ScrollView>

          <View style={styles.bottom}>
            <View style={styles.dots} accessibilityLabel={`Page ${page + 1} of ${PAGES.length}`}>
              {PAGES.map((p, i) => (
                <View key={p.title} style={[styles.dot, { backgroundColor: i === page ? colors.accent : colors.line, width: i === page ? 24 : 8 }]} />
              ))}
            </View>
            <Pressable onPress={last ? finish : () => goTo(page + 1)} style={[styles.cta, { backgroundColor: colors.accent }]}>
              <ThemedText style={[styles.ctaText, { color: colors.onAccent }]}>{page === 0 ? 'Get started' : last ? 'Let’s go' : 'Next'}</ThemedText>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

/** The app icon: purple heart with a pulse line. */
function Logo() {
  return <Image source={require('@/assets/images/icon.png')} style={styles.logo} accessibilityLabel="oevBody logo" />;
}

function MiniTile({ name, kcal, fill }: { name: string; kcal: string; fill: number }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.miniTile, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <ThemedText style={styles.miniName}>{name}</ThemedText>
      <ThemedText style={styles.miniKcal}>{kcal}</ThemedText>
      <View style={[styles.miniTrack, { backgroundColor: colors.line }]}>
        <View style={[styles.miniFill, { width: `${fill * 100}%`, backgroundColor: colors.accent }]} />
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
    <View style={[styles.feature, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <SymbolView name={icon} size={22} tintColor={colors.accentText} />
      <ThemedText style={styles.featureText}>{text}</ThemedText>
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
  top: { height: 44, paddingHorizontal: Spacing.four, alignItems: 'flex-end', justifyContent: 'center' },
  page: { paddingHorizontal: Spacing.four, gap: 12, flexGrow: 1 },
  art: { height: 340, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 30, lineHeight: 36, fontWeight: 800, letterSpacing: -0.5 },
  body: { fontSize: 16, lineHeight: 24 },
  bottom: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.three, paddingTop: Spacing.two, gap: 20 },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  dot: { height: 8, borderRadius: 4 },
  cta: { height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontSize: 17, lineHeight: 22, fontWeight: 700 },
  logo: { width: 180, height: 180, borderRadius: 44 },
  miniGrid: { width: 280, flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  miniTile: { width: 134, height: 120, borderRadius: 20, borderWidth: 1, padding: 14, justifyContent: 'space-between' },
  miniName: { fontSize: 13, lineHeight: 18, fontWeight: 700 },
  miniKcal: { fontSize: 20, lineHeight: 26, fontWeight: 800 },
  miniTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  miniFill: { height: '100%', borderRadius: 3 },
  features: { width: '100%', gap: 12 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 18, borderWidth: 1, padding: Spacing.three },
  featureText: { flex: 1, fontSize: 15, lineHeight: 20, fontWeight: 600 },
  fields: { width: '100%', gap: 10 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 56, borderRadius: 16, borderWidth: 1, paddingHorizontal: Spacing.three },
  fieldLabel: { flex: 1, fontSize: 15, lineHeight: 20, fontWeight: 600 },
  fieldInput: { minWidth: 70, textAlign: 'right', fontSize: 17, fontWeight: 800 },
  fieldUnit: { width: 34, fontSize: 13, lineHeight: 18 },
});
