import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { keepSession } from './keep-session';
import type { DeleteResult, ResetResult, SignInResult, SignUpResult } from './messages';

/**
 * One account for oevBody, oevFits and oevPets. The coach and photo logging need it, and food and
 * training sync through it (src/features/sync). Weight stays on the phone. The database and the server functions are in https://github.com/oevadee/oevDB.
 */
const URL = process.env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '');
const KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY;
/** Where the links in emails open. The page of oevFits sets the password for every app. */
const PASSWORD_PAGE = 'https://oev-fits.vercel.app';

/** Never copied to another phone: two phones with one refresh token would sign each other out. */
const keychain = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

/** Null in a build without the two values in .env.local. */
const client: SupabaseClient<any, 'body'> | null =
  URL && KEY
    ? createClient<any, 'body'>(URL, KEY, {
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
      })
    : null;

/** `off`: this build has no cloud. `loading`: the keychain was not read yet. */
export type AccountState = { status: 'off' | 'loading' | 'out' } | { status: 'in'; id: string; email: string };

let state: AccountState = { status: client ? 'loading' : 'off' };
const listeners = new Set<() => void>();

if (client) {
  // Also reports the saved session at the start.
  client.auth.onAuthStateChange((_, session) => {
    state = session ? { status: 'in', id: session.user.id, email: session.user.email ?? '' } : { status: 'out' };
    listeners.forEach((listener) => listener());
  });
  const refresh = (active: boolean) => void (active ? client.auth.startAutoRefresh() : client.auth.stopAutoRefresh());
  refresh(AppState.currentState === 'active');
  AppState.addEventListener('change', (next) => refresh(next === 'active'));
}

export const getAccount = () => state;

/** For the sync. Null in a build without the cloud. */
export const accountClient = client;

export function useAccount(): AccountState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => state,
  );
}

const refused = (status = 0) => status >= 400 && status < 500;

/** So that every app knows that this person uses oevBody. The coach does the same, so a failure does no harm. */
const join = async () => void (await client!.rpc('join_app'));

export async function signIn(email: string, password: string): Promise<SignInResult> {
  const { error } = await client!.auth.signInWithPassword({ email: email.trim(), password });
  if (!error) {
    await join();
    return 'ok';
  }
  if (error.code === 'email_not_confirmed') return 'unconfirmed';
  if (error.status === 429) return 'busy';
  return refused(error.status) ? 'wrong-password' : 'offline';
}

export async function signUp(email: string, password: string): Promise<SignUpResult> {
  const { data, error } = await client!.auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: PASSWORD_PAGE },
  });
  if (!error) {
    if (!data.session) return 'confirm';
    await join();
    return 'ok';
  }
  if (error.code === 'user_already_exists' || error.code === 'email_exists') return 'exists';
  if (error.code === 'weak_password') return 'weak-password';
  if (error.status === 429) return 'busy';
  return refused(error.status) ? 'bad-email' : 'offline';
}

export async function resetPassword(email: string): Promise<ResetResult> {
  const { error } = await client!.auth.resetPasswordForEmail(email.trim(), { redirectTo: PASSWORD_PAGE });
  if (!error) return 'sent';
  if (error.status === 429) return 'busy';
  return refused(error.status) ? 'bad-email' : 'offline';
}

/** Only on this phone. Works without a connection too. */
export async function signOut(): Promise<void> {
  await client!.auth.signOut({ scope: 'local' });
}

/** The other apps that this login is for, such as oevFits. Null when there was no answer. */
export async function otherApps(): Promise<string[] | null> {
  const { data, error } = await client!.rpc('my_other_apps');
  return error ? null : data;
}

/**
 * Ends the use of oevBody. The login goes too when no other app uses it, or when the person leaves `everywhere`, which
 * empties the other apps. What is on the phone stays.
 */
export async function deleteAccount(everywhere: boolean): Promise<DeleteResult> {
  const { error } = await client!.functions.invoke('delete-account', { body: { app: 'body', everywhere } });
  if (error) return 'failed';
  await signOut();
  return 'ok';
}

/** Calls a function of the database as whoever is signed in. Throws when it did not work. */
export async function callDatabase(name: string, args: object): Promise<unknown> {
  if (!client) throw new Error('No cloud in this build');
  const { data, error } = await client.rpc(name, args);
  if (error) throw error;
  return data;
}

/** Sends JSON to a server function as whoever is signed in. Errors have words that can be shown. */
export async function callFunction(name: 'coach' | 'food-photo', body: unknown): Promise<unknown> {
  if (!client) throw new Error('This isn’t set up yet: add the two Supabase values to .env.local and rebuild. See “AI coach” in the README.');
  const { data } = await client.auth.getSession(); // Renews it when it is old.
  if (!data.session) throw new Error('Sign in to use this. You can do that in Settings.');
  const res = await fetch(`${URL}/functions/v1/${name}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: KEY!, Authorization: `Bearer ${data.session.access_token}` },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (!res) throw new Error('No answer. Check your connection and try again.');
  const answer = await res.json().catch(() => null);
  if (!res.ok) throw new Error(answer?.error ?? 'That didn’t work. Wait a minute and try again.');
  return answer;
}
