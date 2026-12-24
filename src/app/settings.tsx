import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Button, ProfileForm, Settings, SettingsCard, Text } from 'oev-design-system/native';

import { MacroRow } from '@/components/macro-row';
import { changeProfile, usePerson } from '@/features/account/profile';
import { useAccountSettings } from '@/features/account/settings';
import { useDailyTarget } from '@/features/targets/store';

/** In the order that every oev app has. The look applies right away, here and in the other apps. */
export default function SettingsScreen() {
  const account = useAccountSettings();
  const person = usePerson();
  const target = useDailyTarget();

  return (
    <Settings
      profile={
        person?.username ? (
          <SettingsCard title="Profile" icon="person">
            <ProfileForm name={person.name} username={person.username} onSave={changeProfile} />
          </SettingsCard>
        ) : null
      }
      account={account}
      version={`oevBody ${Constants.expoConfig?.version ?? ''}`.trim()}
    >
      <SettingsCard title="Daily targets" icon="target">
        {target ? <MacroRow macros={target} /> : <Text color="textMuted">Set them to see how much is left each day.</Text>}
        <Button
          label={target ? 'Edit targets' : 'Set targets'}
          accessibilityLabel={target ? 'Edit daily targets' : 'Set daily targets'}
          variant="secondary"
          onPress={() => router.push('/targets')}
        />
      </SettingsCard>
      <SettingsCard title="Introduction" icon="sparkles">
        <Button label="Show intro again" accessibilityLabel="Show the app intro again" variant="secondary" onPress={() => router.push('/onboarding')} />
      </SettingsCard>
    </Settings>
  );
}
