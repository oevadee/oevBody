import { router } from 'expo-router';
import { confirmDeleteAccount, type SettingsAccount } from 'oev-design-system/native';
import { useState } from 'react';

import { deleteAccount, otherApps, signOut, useAccount } from './client';

/** The account part of Settings. Undefined in a build without the cloud. */
export function useAccountSettings(): SettingsAccount | undefined {
  const account = useAccount();
  const [busy, setBusy] = useState<SettingsAccount['busy']>(null);
  const [failed, setFailed] = useState(false);
  if (account.status === 'off' || account.status === 'loading') return undefined;

  const remove = async () => {
    setBusy('deleting');
    setFailed(false);
    // Without an answer nothing is lost elsewhere: the server keeps a login that another app uses.
    const others = await otherApps();
    setBusy(null);
    const choice = await confirmDeleteAccount({
      app: 'oevBody',
      message: 'Your food, training and weight stay on this phone.',
      others,
    });
    if (choice === 'cancel') return;
    setBusy('deleting');
    const result = await deleteAccount(choice === 'everywhere');
    setBusy(null);
    setFailed(result !== 'ok');
  };

  return {
    email: account.status === 'in' ? account.email : null,
    signInNote: 'The AI coach and photo logging need an account. One from oevFits or oevPets works too.',
    onSignIn: () => router.push('/sign-in'),
    onSignOut: () => void signOut(),
    onDelete: () => void remove(),
    busy,
    problem: failed ? 'Your account was not deleted. Check your connection and try again.' : null,
  };
}
