import { router } from 'expo-router';
import { Profile, ProfileForm } from 'oev-design-system/native';

import { usePicture } from '@/features/account/picture';
import { changeProfile, usePerson } from '@/features/account/profile';
import { SIGN_IN_NOTE } from '@/features/account/settings';
import { useProfileStats } from '@/features/account/stats';
import { useSyncAttention } from '@/features/sync/run';

export default function ProfileScreen() {
  const person = usePerson();
  return (
    <Profile
      person={person}
      stats={useProfileStats()}
      photo={usePicture()}
      signInNote={SIGN_IN_NOTE}
      onSignIn={() => router.push('/sign-in')}
      form={<ProfileForm name={person?.name} username={person?.username} onSave={changeProfile} />}
      onOpenSettings={() => router.push('/settings')}
      attention={useSyncAttention()}
    />
  );
}
