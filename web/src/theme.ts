import { createThemeStore } from 'oev-design-system/web';

import { supabase } from './account/client';

/**
 * The theme of the account, the same as on the iPhone and in the other oev apps.
 * The key is also in index.html, which paints the saved background before this loads.
 */
export const theme = createThemeStore({
  storageKey: 'oevbody-web.theme',
  call: async (name, args) => {
    const { data, error } = await supabase.rpc(name, args);
    if (error) throw error;
    return data;
  },
  onError: (error) => console.warn('The theme did not sync', error),
});

supabase.auth.onAuthStateChange((_event, session) => theme.setUser(session?.user.id ?? null));
