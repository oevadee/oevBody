import { createThemeStore } from 'oev-design-system/web';

/** The key is also in index.html, which paints the saved background before this loads. */
export const theme = createThemeStore({ storageKey: 'oevbody-web.theme' });
