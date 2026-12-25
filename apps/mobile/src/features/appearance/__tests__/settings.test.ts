import { appearanceStorage, themeSync } from '@/features/appearance/storage';

const mockStore = new Map<string, string>();
const mockCall = jest.fn();

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => mockStore.get(key) ?? null,
    setItemSync: (key: string, value: string) => void mockStore.set(key, value),
  },
}));
jest.mock('@/features/account/client', () => ({ callDatabase: (...args: unknown[]) => mockCall(...args) }));

beforeEach(() => mockStore.clear());

describe('appearance settings', () => {
  it('says when nothing was chosen, so that the account does not take a default for a choice', () => {
    expect(appearanceStorage.read()).toEqual({});
    mockStore.set('appearance', 'not json');
    expect(appearanceStorage.read()).toEqual({});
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

  it('takes over the theme of the account', async () => {
    mockCall.mockResolvedValue({ accentTheme: 'cobalt', preference: 'light' });
    themeSync.setUser('me@example.com');
    await themeSync.refresh();
    expect(mockCall).toHaveBeenCalledWith('my_settings', {});
    expect(appearanceStorage.read()).toEqual({ accentTheme: 'cobalt', preference: 'light' });
    themeSync.setUser(null);
  });
});
