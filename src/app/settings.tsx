import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { paletteFor, Spacing, THEME_IDS, Themes } from '@/constants/theme';
import { useAppearance } from '@/features/appearance/provider';
import { APPEARANCES } from '@/features/appearance/settings';
import { resetOnboarding } from '@/features/onboarding/store';

/** Modal: Light / Dark / System and the color theme. Changes apply right away and are saved on the phone. */
export default function SettingsScreen() {
  const { theme: current, appearance, mode, palette, update } = useAppearance();
  const showIntro = () => {
    resetOnboarding();
    router.back();
    router.push('/onboarding');
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="smallBold" themeColor="textMuted">
          APPEARANCE
        </ThemedText>
        <ThemedView type="surface" style={styles.segment} accessibilityRole="radiogroup">
          {APPEARANCES.map((a) => {
            const selected = a.value === appearance;
            return (
              <Pressable
                key={a.value}
                onPress={() => update({ appearance: a.value })}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={[styles.segmentItem, selected && { backgroundColor: palette.accent }]}>
                <ThemedText type="smallBold" style={selected ? { color: palette.onAccent } : undefined}>
                  {a.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </ThemedView>
        <ThemedText type="small" themeColor="textMuted">
          {appearance === 'system' ? 'Follows your iPhone’s light or dark setting.' : `Always ${mode}, whatever your iPhone uses.`}
        </ThemedText>

        <ThemedText type="smallBold" themeColor="textMuted" style={styles.section}>
          THEME
        </ThemedText>
        <ThemedView type="surface" style={styles.list} accessibilityRole="radiogroup">
          {THEME_IDS.map((id, i) => {
            const selected = id === current;
            return (
              <Pressable
                key={id}
                onPress={() => update({ theme: id })}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={Themes[id].name}
                style={[styles.row, i > 0 && { borderTopColor: palette.line, borderTopWidth: StyleSheet.hairlineWidth }]}>
                <View
                  style={[
                    styles.swatch,
                    { backgroundColor: paletteFor(id, mode).accent, borderColor: selected ? palette.text : 'transparent' },
                  ]}
                />
                <ThemedText style={styles.flex}>{Themes[id].name}</ThemedText>
                {selected ? <ThemedText type="smallBold" themeColor="accentText">✓</ThemedText> : null}
              </Pressable>
            );
          })}
        </ThemedView>

        <Pressable onPress={showIntro} style={styles.section} accessibilityLabel="Show the app intro again">
          <ThemedText type="linkPrimary">Show intro again</ThemedText>
        </Pressable>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.two },
  section: { marginTop: Spacing.three },
  segment: { flexDirection: 'row', borderRadius: 12, padding: 3 },
  segmentItem: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 40, borderRadius: 9 },
  list: { borderRadius: 16, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 48, paddingHorizontal: Spacing.three },
  swatch: { width: 24, height: 24, borderRadius: 12, borderWidth: 2 },
  flex: { flex: 1 },
});
