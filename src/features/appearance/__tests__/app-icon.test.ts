import { accentThemeIds, DEFAULT_ACCENT_THEME } from 'oev-design-system/tokens';
import { appIconFor } from 'oev-design-system/app-icon';

import appJson from '../../../../app.json';

type Icon = { name: string; ios: Record<string, string> };

it('every theme but the default has its own icon in app.json, with all three variants', () => {
  const plugins = appJson.expo.plugins as unknown[];
  const [, icons] = plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-alternate-app-icons') as [string, Icon[]];
  expect(icons.map(({ name }) => name)).toEqual(accentThemeIds.filter((id) => id !== DEFAULT_ACCENT_THEME).map(appIconFor));
  for (const { ios } of icons) expect(Object.keys(ios).sort()).toEqual(['dark', 'light', 'tinted']);
});
