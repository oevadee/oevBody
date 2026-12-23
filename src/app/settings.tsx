import { router } from 'expo-router';
import { AccentThemePicker, Button, Screen, Segmented, SettingsCard, spacing, Text, useTheme } from 'oev-design-system/native';
import { StyleSheet } from 'react-native';

import { AccountCard } from '@/components/account-card';
import { APPEARANCES } from '@/features/appearance/settings';
import { resetOnboarding } from '@/features/onboarding/store';

/** Modal: Light / Dark / System and the color theme. Changes apply right away and are saved on the phone. */
export default function SettingsScreen() {
  const { preference, setPreference, scheme } = useTheme();
  const showIntro = () => {
    resetOnboarding();
    router.back();
    router.push('/onboarding');
  };

  return (
    <Screen scroll style={styles.content}>
      <SettingsCard title="Appearance" icon="circle.lefthalf.filled">
        <Segmented
          label="Appearance"
          options={APPEARANCES}
          value={preference}
          onChange={setPreference}
        />
        <Text variant="caption" color="textMuted">
          {preference === 'system' ? 'Follows your iPhone’s light or dark setting.' : `Always ${scheme}, whatever your iPhone uses.`}
        </Text>
      </SettingsCard>
      <SettingsCard title="Theme" icon="paintpalette">
        <AccentThemePicker />
      </SettingsCard>
      <AccountCard />
      <Button label="Show intro again" accessibilityLabel="Show the app intro again" variant="quiet" onPress={showIntro} />
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { gap: spacing.md } });
