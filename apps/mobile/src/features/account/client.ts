import { accountCalls, LIVE_KEY, LIVE_URL } from '@oevbody/core/account/calls';
import { keepSession } from '@oevbody/core/account/keep-session';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';


/** The live database, or another one for development. Food and training sync through it too (src/features/sync). */
const URL = (process.env.EXPO_PUBLIC_SUPABASE_URL || LIVE_URL).replace(/\/+$/, '');
const KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY || LIVE_KEY;

/** Never copied to another phone: two phones with one refresh token would sign each other out. */
const keychain = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

/** For the sync. */
export const accountClient: SupabaseClient<any, 'body'> = createClient<any, 'body'>(URL, KEY, {
  db: { schema: 'body' },
  auth: {
    storage: {
      getItem: (name) => SecureStore.getItemAsync(name, keychain),
      setItem: (name, value) => SecureStore.setItemAsync(name, value, keychain),
      removeItem: (name) => SecureStore.deleteItemAsync(name, keychain),
    },
    storageKey: 'oevbody-session',
    detectSessionInUrl: false,
  },
  global: { fetch: keepSession(fetch) },
});

export const {
  signIn, signUp, resetPassword, signOut, otherApps, deleteAccount, loadProfile, saveProfile, addPicture, removePicture, pictureUrl,
} = accountCalls(accountClient, URL);

/** `loading`: the keychain was not read yet. */
export type AccountState = { status: 'loading' | 'out' } | { status: 'in'; id: string; email: string };

let state: AccountState = { status: 'loading' };
const listeners = new Set<() => void>();

// Also reports the saved session at the start.
accountClient.auth.onAuthStateChange((_, session) => {
  state = session ? { status: 'in', id: session.user.id, email: session.user.email ?? '' } : { status: 'out' };
  listeners.forEach((listener) => listener());
});
const refresh = (active: boolean) => void (active ? accountClient.auth.startAutoRefresh() : accountClient.auth.stopAutoRefresh());
refresh(AppState.currentState === 'active');
AppState.addEventListener('change', (next) => refresh(next === 'active'));

export const getAccount = () => state;

export function useAccount(): AccountState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => state,
  );
}

/** Calls a function of the database as whoever is signed in. Throws when it did not work. */
export async function callDatabase(name: string, args: object): Promise<unknown> {
  const { data, error } = await accountClient.rpc(name, args);
  if (error) throw error;
  return data;
}

/** Sends JSON to a server function as whoever is signed in. Errors have words that can be shown. */
export async function callFunction(name: 'coach' | 'food-photo', body: unknown): Promise<unknown> {
  const { data } = await accountClient.auth.getSession(); // Renews it when it is old.
  if (!data.session) throw new Error('Sign in to use this. You can do that in Settings.');
  const res = await fetch(`${URL}/functions/v1/${name}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: KEY, Authorization: `Bearer ${data.session.access_token}` },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (!res) throw new Error('No answer. Check your connection and try again.');
  const answer = await res.json().catch(() => null);
  if (!res.ok) throw new Error(answer?.error ?? 'That didn’t work. Wait a minute and try again.');
  return answer;
}
