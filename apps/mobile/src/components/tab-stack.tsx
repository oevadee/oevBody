import { router } from 'expo-router';
import { TabStack as SharedStack, type TabStackProps } from 'oev-design-system/navigation';

import { usePerson } from '@/features/account/profile';
import { useSyncAttention } from '@/features/sync/run';

/** The header of a tab, with the way to the profile. */
export function TabStack(props: Omit<TabStackProps, 'profile'>) {
  const person = usePerson();
  const attention = useSyncAttention();
  return <SharedStack {...props} profile={{ person, attention, onPress: () => router.push('/profile') }} />;
}
