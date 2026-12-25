import type { Profile } from '@oevbody/core/account/calls';
import type { Person, SaveProfileResult } from 'oev-design-system/tokens';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { loadProfile, pictureUrl, saveProfile } from './client';

type Value = {
  email: string;
  /** Undefined until it loaded. */
  person: Person | undefined;
  refresh: () => Promise<void>;
  save: (profile: { name: string; username: string }) => Promise<SaveProfileResult>;
};
const Context = createContext<Value | null>(null);

/** The name and picture that every oev app shares. Mount it anew for another person. */
export function PersonProvider({ userId, email, children }: { userId: string; email: string; children: ReactNode }) {
  const [profile, setProfile] = useState<Profile>();
  const asked = useRef(0);

  const refresh = useCallback(async () => {
    const mine = ++asked.current;
    try {
      const next = await loadProfile();
      if (mine === asked.current) setProfile(next);
    } catch (error) {
      console.warn('The profile did not load', error);
    }
  }, []);
  const save: Value['save'] = async (change) => {
    const result = await saveProfile(change);
    if (result === 'ok') await refresh();
    return result;
  };

  useEffect(() => {
    void refresh();
    // What another app changed meanwhile.
    const onShow = () => void (document.visibilityState === 'visible' && refresh());
    document.addEventListener('visibilitychange', onShow);
    window.addEventListener('online', onShow);
    return () => {
      document.removeEventListener('visibilitychange', onShow);
      window.removeEventListener('online', onShow);
    };
  }, [refresh]);

  const person = profile && {
    id: userId, name: profile.displayName, username: profile.username, pictureUrl: pictureUrl(profile.avatarPath),
  };
  return <Context value={{ email, person, refresh, save }}>{children}</Context>;
}

export function usePerson(): Value {
  const value = useContext(Context);
  if (!value) throw new Error('usePerson needs PersonProvider');
  return value;
}
