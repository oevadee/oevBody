import { parseSettings } from '@/features/appearance/settings';
import { appearanceStorage } from '@/features/appearance/storage';

const mockStore = new Map<string, string>();

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => mockStore.get(key) ?? null,
    setItemSync: (key: string, value: string) => void mockStore.set(key, value),
  },
}));

beforeEach(() => mockStore.clear());

const DEFAULTS = { theme: 'ultraviolet', appearance: 'dark' };

describe('appearance settings', () => {
  it('defaults to Ultraviolet, dark, when nothing is saved or the value is broken', () => {
    expect(parseSettings(null)).toEqual(DEFAULTS);
    expect(parseSettings('not json')).toEqual(DEFAULTS);
  });

  it('keeps valid saved values and replaces unknown ones', () => {
    expect(parseSettings('{"theme":"cobalt","appearance":"system"}')).toEqual({ theme: 'cobalt', appearance: 'system' });
    expect(parseSettings('{"theme":"mauve","appearance":"dim"}')).toEqual(DEFAULTS);
  });

  it('reads what older versions saved', () => {
    mockStore.set('appearance', '{"theme":"hotPink","appearance":"light"}');
    expect(appearanceStorage.read()).toEqual({ accentTheme: 'hotPink', preference: 'light' });
  });

  it('changes one setting without losing the other', () => {
    appearanceStorage.write({ accentTheme: 'tangerine' });
    appearanceStorage.write({ preference: 'system' });
    expect(JSON.parse(mockStore.get('appearance')!)).toEqual({ theme: 'tangerine', appearance: 'system' });
  });
});
