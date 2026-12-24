import { createClient, type Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';

import { keepSession } from '@/features/account/keep-session';
import type { DeleteResult, ResetResult, SignInResult, SignUpResult } from '@/features/account/messages';

// Both are public: everybody who opens the site gets them. The database lets each person see only their own rows.
const URL = import.meta.env.VITE_SUPABASE_URL || 'https://tyvnyxzwbdillytwjcqm.supabase.co';
const KEY = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_BPUTvTdsTSNNHlu67OADgQ_5LUPxKYZ';
/** Where the links in emails open. The page of oevFits sets the password for every app. */
const PASSWORD_PAGE = 'https://oev-fits.vercel.app';

/** One account for oevBody, oevFits and oevPets. The database is in https://github.com/oevadee/oevDB. */
export const supabase = createClient<any, 'body'>(URL, KEY, {
  db: { schema: 'body' },
  auth: { storageKey: 'oevbody-web.session', detectSessionInUrl: false },
  global: { fetch: keepSession((input, init) => fetch(input, init)) },
});

/** Undefined while it is read from storage, null when signed out. */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null>();
  useEffect(() => {
    // Also reports the saved session at the start.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

const refused = (status = 0) => status >= 400 && status < 500;

/** So that every app knows that this person uses oevBody. Saving something does the same, so a failure does no harm. */
const join = async () => void (await supabase.rpc('join_app'));

export async function signIn(email: string, password: string): Promise<SignInResult> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (!error) {
    await join();
    return 'ok';
  }
  if (error.code === 'email_not_confirmed') return 'unconfirmed';
  if (error.status === 429) return 'busy';
  return refused(error.status) ? 'wrong-password' : 'offline';
}

export async function signUp(email: string, password: string): Promise<SignUpResult> {
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: PASSWORD_PAGE } });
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
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: PASSWORD_PAGE });
  if (!error) return 'sent';
  if (error.status === 429) return 'busy';
  return refused(error.status) ? 'bad-email' : 'offline';
}

/** Only in this browser. Works without a connection too. */
export const signOut = async () => void (await supabase.auth.signOut({ scope: 'local' }));

/** The other apps that this login is for, such as oevFits. Null when there was no answer. */
export async function otherApps(): Promise<string[] | null> {
  const { data, error } = await supabase.rpc('my_other_apps');
  return error ? null : data;
}

/** Deletes everything of oevBody. The login goes too when no other app uses it, or when the person leaves `everywhere`. */
export async function deleteAccount(everywhere: boolean): Promise<DeleteResult> {
  const { error } = await supabase.functions.invoke('delete-account', { body: { app: 'body', everywhere } });
  if (error) return 'failed';
  await signOut();
  return 'ok';
}

/** Sends JSON to a server function as whoever is signed in. Errors have words that can be shown. */
export async function callFunction(name: 'coach' | 'food-photo', body: unknown): Promise<unknown> {
  const { data } = await supabase.auth.getSession(); // Renews it when it is old.
  if (!data.session) throw new Error('Sign in again to use this.');
  let response: Response;
  try {
    response = await fetch(`${URL}/functions/v1/${name}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: KEY, Authorization: `Bearer ${data.session.access_token}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('No answer. Check your connection and try again.');
  }
  const answer = await response.json().catch(() => null);
  if (!response.ok) throw new Error(answer?.error ?? 'That did not work. Try again.');
  return answer;
}
