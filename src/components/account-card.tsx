import { router } from 'expo-router';
import { Button, SettingsCard, Text } from 'oev-design-system/native';
import { useState } from 'react';
import { Alert } from 'react-native';

import { deleteAccount, otherApps, signOut, useAccount } from '@/features/account/client';

/** The account part of Settings. Nothing in a build without the cloud. */
export function AccountCard() {
  const account = useAccount();
  const [deleting, setDeleting] = useState(false);
  const [failed, setFailed] = useState(false);
  if (account.status === 'off' || account.status === 'loading') return null;

  const remove = async (everywhere: boolean) => {
    setDeleting(true);
    setFailed(false);
    const result = await deleteAccount(everywhere);
    setDeleting(false);
    setFailed(result !== 'ok');
  };

  const ask = async () => {
    setDeleting(true);
    const others = await otherApps();
    setDeleting(false);
    const stays = 'Your food, training and weight stay on this phone.';
    if (!others?.length) {
      // Without an answer nothing is lost elsewhere: the server keeps a login that another app uses.
      Alert.alert('Delete your account?', `Your login is deleted for good. ${stays}`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete account', style: 'destructive', onPress: () => void remove(false) },
      ]);
      return;
    }
    const names = others.join(' and ');
    Alert.alert('Delete your account?', `${stays} You use this login for ${names} too. Keep it there, or delete everything?`, [
      { text: 'Delete only oevBody', style: 'destructive', onPress: () => void remove(false) },
      { text: `Delete ${names} too`, style: 'destructive', onPress: () => void remove(true) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  return (
    <SettingsCard title="Account" icon="person.crop.circle">
      {account.status === 'in' ? (
        <>
          <Text>{account.email}</Text>
          <Button label="Sign out" variant="secondary" disabled={deleting} onPress={() => void signOut()} />
          {failed ? <Text color="danger">Your account was not deleted. Check your connection and try again.</Text> : null}
          <Button label="Delete account" variant="danger" loading={deleting} onPress={() => void ask()} />
        </>
      ) : (
        <>
          <Text color="textMuted">The AI coach and photo logging need an account. One from oevFits or oevPets works too.</Text>
          <Button label="Sign in" variant="secondary" onPress={() => router.push('/sign-in')} />
        </>
      )}
    </SettingsCard>
  );
}
