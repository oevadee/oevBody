import { accountCalls, LIVE_KEY, LIVE_URL } from '@oevbody/core/account/calls';
import { keepSession } from '@oevbody/core/account/keep-session';
import { createClient, type Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';


/** The live database, or a local one for development. Written out in full: Next.js replaces each name while it builds. */
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL || LIVE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || LIVE_KEY;

export const supabase = createClient<any, 'body'>(URL, KEY, {
  db: { schema: 'body' },
  auth: { storageKey: 'oevbody-web.session', detectSessionInUrl: false },
  global: { fetch: keepSession((input, init) => fetch(input, init)) },
});

export const {
  signIn, signUp, resetPassword, signOut, otherApps, deleteAccount, loadProfile, saveProfile, addPicture, removePicture, pictureUrl,
} = accountCalls(supabase, URL);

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
