import type { SupabaseClient } from '@supabase/supabase-js';
import type { ForgotResult, SaveProfileResult, SignInResult, SignUpResult } from 'oev-design-system/tokens';

/**
 * One account for oevBody, oevFits and oevPets, on the iPhone and the web. The database and the server functions are in
 * https://github.com/oevadee/oevDB. Both values are public: each person sees only their own rows.
 */
export const LIVE_URL = 'https://tyvnyxzwbdillytwjcqm.supabase.co';
export const LIVE_KEY = 'sb_publishable_BPUTvTdsTSNNHlu67OADgQ_5LUPxKYZ';

/** Where the links in emails open. The page of oevFits sets the password for every app. */
const PASSWORD_PAGE = 'https://oev-fits.vercel.app';
const PICTURES = 'avatars';

export type DeleteResult = 'ok' | 'failed';
/** The same in every oev app. Null is never chosen. */
export type Profile = { username: string | null; displayName: string | null; avatarPath: string | null };

type Failure = { status?: number; code?: string };

/** An answer of the server that says nothing about what was typed, or no answer at all. */
const silence = ({ status }: Failure) => (status ? 'unavailable' : 'offline');
const refused = ({ status = 0 }: Failure) => status >= 400 && status < 500;

const text = (value: unknown) => (typeof value === 'string' && value ? value : null);

export function asProfile(answer: unknown): Profile | null {
  if (typeof answer !== 'object' || answer === null) return null;
  const { username, displayName, avatarPath } = answer as Record<string, unknown>;
  return { username: text(username), displayName: text(displayName), avatarPath: text(avatarPath) };
}

/** What the iPhone and the web ask of the account in the same way. */
export function accountCalls(client: SupabaseClient<any, 'body'>, url: string) {
  /** So that every app knows that this person uses oevBody. Saving something does the same, so a failure does no harm. */
  const join = async () => void (await client.rpc('join_app'));
  /** Tries once. A file left behind costs a few KB and nothing else. */
  const dropPicture = (path: string) => void client.storage.from(PICTURES).remove([path]).catch(() => undefined);
  const setPicture = async (path: string | null) => {
    const { data, error } = await client.rpc('set_avatar', { p_path: path });
    if (error) throw error;
    if (typeof data === 'string' && data) dropPicture(data);
  };
  /** Only on this device. Works without a connection too. */
  const signOut = async () => void (await client.auth.signOut({ scope: 'local' }));

  return {
    signOut,

    async signIn(email: string, password: string): Promise<SignInResult> {
      const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (!error) {
        await join();
        return 'ok';
      }
      if (error.code === 'email_not_confirmed') return 'unconfirmed';
      if (error.status === 429) return 'busy';
      return refused(error) ? 'wrong-password' : silence(error);
    },

    async signUp(email: string, password: string): Promise<SignUpResult> {
      const { data, error } = await client.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: PASSWORD_PAGE } });
      if (!error) {
        if (!data.session) return 'confirm';
        await join();
        return 'ok';
      }
      if (error.code === 'user_already_exists' || error.code === 'email_exists') return 'exists';
      if (error.code === 'weak_password') return 'weak-password';
      if (error.code === 'signup_disabled') return 'closed';
      if (error.status === 429) return 'busy';
      return refused(error) ? 'bad-email' : silence(error);
    },

    async resetPassword(email: string): Promise<ForgotResult> {
      const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: PASSWORD_PAGE });
      if (!error) return 'sent';
      if (error.status === 429) return 'busy';
      return refused(error) ? 'bad-email' : silence(error);
    },

    /** The other apps that this login is for, such as oevFits. Null when there was no answer. */
    async otherApps(): Promise<string[] | null> {
      const { data, error } = await client.rpc('my_other_apps');
      return error ? null : data;
    },

    /**
     * Ends the use of oevBody, and signs out. The login goes too when no other app uses it, or when the person leaves
     * `everywhere`, which empties the other apps.
     */
    async deleteAccount(everywhere: boolean): Promise<DeleteResult> {
      const { error } = await client.functions.invoke('delete-account', { body: { app: 'body', everywhere } });
      if (error) return 'failed';
      await signOut();
      return 'ok';
    },

    /** Throws when there was no answer. */
    async loadProfile(): Promise<Profile> {
      const { data, error } = await client.rpc('my_profile');
      if (error) throw error;
      const profile = asProfile(data);
      if (!profile) throw new Error('Not a profile');
      return profile;
    },

    async saveProfile({ name, username }: { name: string; username: string }): Promise<SaveProfileResult> {
      const { data, error, status } = await client.rpc('save_profile', { p_username: username, p_display_name: name });
      return error ? silence({ status }) : (data as SaveProfileResult);
    },

    /** Takes a square JPEG. Throws when it did not work, and then the old picture stays. */
    async addPicture(userId: string, picture: Blob | ArrayBuffer): Promise<void> {
      const path = `${userId}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12).padEnd(8, '0')}.jpg`;
      const { error } = await client.storage.from(PICTURES).upload(path, picture, { contentType: 'image/jpeg' });
      if (error) throw error;
      try {
        await setPicture(path);
      } catch (problem) {
        dropPicture(path);
        throw problem;
      }
    },

    removePicture: () => setPicture(null),

    pictureUrl: (path: string | null) => (path ? `${url}/storage/v1/object/public/${PICTURES}/${path}` : null),
  };
}
