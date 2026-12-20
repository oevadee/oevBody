import { THEME_IDS, Themes } from '@/constants/theme';
import { DEFAULT_SETTINGS, parseSettings, resolveMode } from '@/features/appearance/settings';

describe('appearance settings', () => {
  it('defaults to Ultraviolet, dark, when nothing is saved or the value is broken', () => {
    expect(parseSettings(null)).toEqual({ theme: 'ultraviolet', appearance: 'dark' });
    expect(parseSettings('not json')).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid saved values and replaces unknown ones', () => {
    expect(parseSettings('{"theme":"cobalt","appearance":"system"}')).toEqual({ theme: 'cobalt', appearance: 'system' });
    expect(parseSettings('{"theme":"mauve","appearance":"dim"}')).toEqual(DEFAULT_SETTINGS);
  });

  it('follows the system only when System is chosen', () => {
    expect(resolveMode('system', 'light')).toBe('light');
    expect(resolveMode('system', 'dark')).toBe('dark');
    expect(resolveMode('system', null)).toBe('dark');
    expect(resolveMode('light', 'dark')).toBe('light');
    expect(resolveMode('dark', 'light')).toBe('dark');
  });

  it('has all seven oevFits themes with the same roles in both modes', () => {
    expect(THEME_IDS).toHaveLength(7);
    const roles = Object.keys(Themes.ultraviolet.dark).sort();
    for (const id of THEME_IDS) {
      expect(Object.keys(Themes[id].dark).sort()).toEqual(roles);
      expect(Object.keys(Themes[id].light).sort()).toEqual(roles);
    }
  });
});
