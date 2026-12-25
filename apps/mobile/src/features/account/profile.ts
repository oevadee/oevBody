import { asProfile, type Profile } from '@oevbody/core/account/calls';
import Storage from 'expo-sqlite/kv-store';
import type { Person } from 'oev-design-system/tokens';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { getAccount, loadProfile, pictureUrl, saveProfile, useAccount } from './client';

const KEY = 'account-profile';

/** The last one that this phone saw, so that name and picture are there without a connection. */
type Saved = { user: string; profile: Profile };

function readSaved(): Saved | null {
  try {
    const saved = JSON.parse(Storage.getItemSync(KEY) ?? 'null');
    const profile = asProfile(saved?.profile);
    return profile && typeof saved.user === 'string' ? { user: saved.user, profile } : null;
  } catch {
    return null;
  }
}

let saved = readSaved();
let asked = 0;
const listeners = new Set<() => void>();

/** Gets the name and picture that every oev app shares. Without an answer the last one stays. */
export async function refreshProfile(): Promise<void> {
  const account = getAccount();
  if (account.status !== 'in') return;
  const mine = ++asked;
  const profile = await loadProfile().catch((error: unknown) => {
    console.warn('The profile did not load', error);
    return null;
  });
  const now = getAccount();
  // An older answer, or one for somebody who left meanwhile.
  if (!profile || mine !== asked || now.status !== 'in' || now.id !== account.id) return;
  saved = { user: account.id, profile };
  Storage.setItemSync(KEY, JSON.stringify(saved));
  listeners.forEach((listener) => listener());
}

export async function changeProfile(change: { name: string; username: string }) {
  const result = await saveProfile(change);
  if (result === 'ok') await refreshProfile();
  return result;
}

/** Null when signed out, and undefined when this phone never loaded it. */
export function usePerson(): Person | null | undefined {
  const account = useAccount();
  const known = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => saved,
  );
  if (account.status === 'out') return null;
  if (account.status !== 'in' || known?.user !== account.id) return undefined;
  const { username, displayName, avatarPath } = known.profile;
  return { id: account.id, name: displayName, username, pictureUrl: pictureUrl(avatarPath), pictureKey: avatarPath ?? undefined };
}

/** Loads the profile after signing in and whenever the app is opened. Goes once in the root layout. */
export function useProfileRefresh(): void {
  const account = useAccount();
  const id = account.status === 'in' ? account.id : null;
  useEffect(() => {
    if (!id) return;
    void refreshProfile();
    const app = AppState.addEventListener('change', (next) => {
      if (next === 'active') void refreshProfile();
    });
    return () => app.remove();
  }, [id]);
}
