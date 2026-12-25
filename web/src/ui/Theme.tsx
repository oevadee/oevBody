'use client';

import Link from 'next/link';
import { createThemeStore, LinkProvider, ThemeProvider } from 'oev-design-system/web';
import { useEffect, type ReactNode } from 'react';

import { supabase } from '../account/client';

import { THEME_KEY } from './themeKey';

/** The theme of the account, the same as on the iPhone and in the other oev apps. This browser keeps a copy for the first paint. */
const theme = createThemeStore({
  storageKey: THEME_KEY,
  call: async (name, args) => {
    const { data, error } = await supabase.rpc(name, args);
    if (error) throw error;
    return data;
  },
  onError: (error) => console.warn('The theme did not sync', error),
});
theme.apply();

/** What every part of the design system needs around it: the theme, and how a link opens a page. */
export function Theme({ children }: { children: ReactNode }) {
  useEffect(() => {
    // Also reports the saved session at the start.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => theme.setUser(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  return <ThemeProvider store={theme}><LinkProvider link={Link}>{children}</LinkProvider></ThemeProvider>;
}
