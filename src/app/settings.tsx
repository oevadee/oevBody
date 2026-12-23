import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Button, Settings, SettingsCard } from 'oev-design-system/native';

import { useAccountSettings } from '@/features/account/settings';
import { resetOnboarding } from '@/features/onboarding/store';

/** Modal, in the order that every oev app has. The look applies right away, here and in the other apps. */
export default function SettingsScreen() {
  const account = useAccountSettings();
  const showIntro = () => {
    resetOnboarding();
    router.back();
    router.push('/onboarding');
  };

  return (
    <Settings account={account} version={`oevBody ${Constants.expoConfig?.version ?? ''}`.trim()}>
      <SettingsCard title="Introduction" icon="sparkles">
        <Button label="Show intro again" accessibilityLabel="Show the app intro again" variant="secondary" onPress={showIntro} />
      </SettingsCard>
    </Settings>
  );
}
