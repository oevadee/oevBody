import { router } from 'expo-router';
import { confirmDeleteAccount, Text, type SettingsAccount } from 'oev-design-system/native';
import { createElement, useState } from 'react';

import { forgetAccount, useSyncStatus, type SyncStatus } from '@/features/sync/run';

import { deleteAccount, otherApps, signOut, useAccount } from './client';

const SYNC: Record<SyncStatus, string> = {
  syncing: 'Syncing your food and training…',
  synced: 'Your food and training are up to date.',
  waiting: 'Not synced yet. Everything is saved on this phone, and oevBody tries again when you open it.',
  'other-account': 'Not syncing: the food and training on this phone belong to another account. Sign in with the account you used before.',
};

/** The account part of Settings. Undefined in a build without the cloud. */
export function useAccountSettings(): SettingsAccount | undefined {
  const account = useAccount();
  const sync = useSyncStatus();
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
      message: 'Your food, training and weight stay on this phone. The web app loses them.',
      others,
    });
    if (choice === 'cancel') return;
    setBusy('deleting');
    const result = await deleteAccount(choice === 'everywhere');
    setBusy(null);
    if (result === 'ok') forgetAccount();
    setFailed(result !== 'ok');
  };

  return {
    email: account.status === 'in' ? account.email : null,
    signInNote: 'With an account you have the same food and training on the web, and can use the AI coach and photo logging. One from oevFits or oevPets works too.',
    onSignIn: () => router.push('/sign-in'),
    onSignOut: () => void signOut(),
    onDelete: () => void remove(),
    busy,
    children: account.status === 'in' ? createElement(Text, { variant: 'caption', color: 'textMuted' }, SYNC[sync]) : null,
    problem: failed ? 'Your account was not deleted. Check your connection and try again.' : null,
  };
}
