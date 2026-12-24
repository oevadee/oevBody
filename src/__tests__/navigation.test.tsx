import { act, screen, userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

import RootLayout from '@/app/_layout';
import TabsLayout from '@/app/(tabs)/_layout';
import TodayLayout from '@/app/(tabs)/(today)/_layout';
import FoodsLayout from '@/app/(tabs)/foods/_layout';
import TrainLayout from '@/app/(tabs)/train/_layout';
import type { AccountState } from '@/features/account/client';

// The real navigator with the real layouts; the screens, the phone and the database are stand-ins.

const mockSeen = new Set<string>();
let mockAccount: AccountState = { status: 'out' };
jest.mock('@/features/account/client', () => ({ useAccount: () => mockAccount }));
jest.mock('@/features/account/profile', () => ({ usePerson: () => null, useProfileRefresh: () => {} }));
jest.mock('@/features/sync/run', () => ({ useSync: () => {}, useSyncAttention: () => null }));
jest.mock('@/features/appearance/storage', () => ({ themeSync: { read: () => null, write: () => {} }, useThemeSync: () => {} }));
jest.mock('@/db/foods/provider', () => ({ FoodsDbProvider: ({ children }: { children: unknown }) => children }));
jest.mock('@/db/user/client', () => ({ userDb: {} }));
jest.mock('../../drizzle/migrations', () => ({}));
jest.mock('drizzle-orm/expo-sqlite/migrator', () => ({ useMigrations: () => ({ success: true }) }));
jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: async () => {}, hideAsync: async () => {} }));
jest.mock('expo-system-ui', () => ({ setBackgroundColorAsync: async () => {} }));
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: (key: string) => (mockSeen.has(key) ? '1' : null), setItemSync: (key: string) => void mockSeen.add(key) },
}));

const page = (name: string) =>
  function Page() {
    return <Text>{name}</Text>;
  };
const routes = {
  _layout: RootLayout,
  '(tabs)/_layout': TabsLayout,
  '(tabs)/(today)/_layout': TodayLayout,
  '(tabs)/(today)/index': page('today page'),
  '(tabs)/foods/_layout': FoodsLayout,
  '(tabs)/foods/index': page('foods page'),
  '(tabs)/train/_layout': TrainLayout,
  '(tabs)/train/index': page('train page'),
  'foods/[key]': page('one food'),
  'foods/recipes/index': page('recipes page'),
  'foods/recipes/[id]': page('one recipe'),
  'train/[id]': page('one workout'),
  profile: page('profile page'),
  settings: page('settings page'),
  welcome: page('welcome page'),
  onboarding: page('intro page'),
  targets: page('targets page'),
  ...Object.fromEntries(['food-new', 'recipe-edit', 'plan-day-edit', 'photo-log', 'coach', 'meal', 'sign-in', 'form-check'].map((name) => [name, page(name)])),
};
const start = (initialUrl = '/') => renderRouter(routes, { initialUrl });

beforeEach(() => {
  mockAccount = { status: 'out' };
  mockSeen.clear();
});

it('asks somebody who updates and is signed out to sign in, once', async () => {
  mockSeen.add('onboarding-seen');
  await start();
  expect(await screen.findByText('welcome page')).toBeOnTheScreen();
});

it('goes to the intro for somebody new who is signed in already', async () => {
  mockAccount = { status: 'in', id: 'me', email: 'me@example.com' };
  await start();
  expect(await screen.findByText('intro page')).toBeOnTheScreen();
});

describe('after the first start', () => {
  beforeEach(() => ['welcome-seen', 'onboarding-seen'].forEach((key) => mockSeen.add(key)));

  it('opens the profile from a tab', async () => {
    await start();
    expect(screen).toHavePathname('/');
    // One on each of the three tabs.
    const buttons = await screen.findAllByRole('button', { name: 'Profile' });
    expect(buttons).toHaveLength(3);
    await userEvent.setup().press(buttons[0]);
    expect(await screen.findByText('profile page')).toBeOnTheScreen();
  });

  it('opens foods, recipes and workouts over the tabs', async () => {
    await start();
    for (const [href, name] of [
      ['/foods', 'foods page'],
      ['/foods/off:123', 'one food'],
      ['/foods/recipes', 'recipes page'],
      ['/foods/recipes/4', 'one recipe'],
      ['/train/7', 'one workout'],
    ]) {
      await act(async () => router.push(href as never));
      expect(await screen.findByText(name)).toBeOnTheScreen();
    }
    await act(async () => router.dismissAll());
    expect(screen).toHavePathname('/foods');
  });

  it('adds a food from the header of Foods', async () => {
    await start('/foods');
    await userEvent.setup().press(await screen.findByRole('button', { name: 'Add your own food' }));
    expect(await screen.findByText('food-new')).toBeOnTheScreen();
  });

  it('gives a form a way out', async () => {
    await start();
    await act(async () => router.push('/targets'));
    expect(await screen.findByRole('button', { name: 'Cancel' })).toBeOnTheScreen();
  });
});
