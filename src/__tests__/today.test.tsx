import { render, screen, userEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import TodayScreen from '@/app/(tabs)/index';
import { Themes } from '@/constants/theme';

const mockRouter = { push: jest.fn(), setParams: jest.fn(), back: jest.fn(), navigate: jest.fn() };
let mockEntries: object[] = [];

jest.mock('expo-router', () => ({
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => ({}),
}));
jest.mock('expo-symbols', () => ({ SymbolView: () => null }));
jest.mock('@/hooks/use-theme', () => ({ useTheme: () => require('@/constants/theme').Themes.ultraviolet.dark }));
jest.mock('@/db/user/client', () => ({ userDb: require('@/test/mocks').fakeDb() }));
jest.mock('drizzle-orm/expo-sqlite', () => ({ useLiveQuery: () => ({ data: mockEntries }) }));
jest.mock('@/features/targets/store', () => ({
  useDailyTarget: () => ({ id: 1, kcal: 2300, proteinG: 150, carbsG: 250, fatG: 70 }),
}));
jest.mock('@/features/onboarding/store', () => ({ hasSeenOnboarding: () => true }));

const entry = (id: number, meal: string, name: string, kcal: number) => ({
  id,
  meal,
  name,
  kcal,
  proteinG: 10,
  carbsG: 20,
  fatG: 5,
  grams: 100,
  unit: 'g',
  date: '2026-12-20',
});

beforeEach(() => {
  jest.clearAllMocks();
  mockEntries = [entry(1, 'breakfast', 'Oatmeal', 290), entry(2, 'breakfast', 'Banana', 105), entry(3, 'lunch', 'Chicken bowl', 730)];
});

describe('Today', () => {
  it('shows every meal as a tile without the old add and photo buttons', async () => {
    await render(<TodayScreen />);
    for (const name of ['Breakfast', 'Lunch', 'Dinner', 'Snacks']) expect(screen.getByText(name)).toBeOnTheScreen();
    expect(screen.getByText('395 kcal')).toBeOnTheScreen();
    expect(screen.getByText('Oatmeal, Banana')).toBeOnTheScreen();
    expect(screen.getAllByText('Nothing yet')).toHaveLength(2);
    expect(screen.queryByText('+ Add')).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/from a photo/)).not.toBeOnTheScreen();
  });

  it('opens the meal sheet when a tile is tapped', async () => {
    const user = userEvent.setup();
    await render(<TodayScreen />);
    await user.press(screen.getByLabelText(/^Lunch,/));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/meal', params: { meal: 'lunch', date: expect.any(String) } });
  });

  it('shows kcal left against the target, and the card opens targets', async () => {
    const user = userEvent.setup();
    await render(<TodayScreen />);
    expect(screen.getByText('1,175')).toBeOnTheScreen(); // 2300 - 1125
    expect(screen.getByText('kcal left')).toBeOnTheScreen();
    await user.press(screen.getByLabelText('Edit daily targets'));
    expect(mockRouter.push).toHaveBeenCalledWith('/targets');
  });

  it('draws tiles, the day card and the gear as filled cards (styles not lost)', async () => {
    await render(<TodayScreen />);
    const surface = Themes.ultraviolet.dark.surface;
    for (const label of [/^Breakfast,/, 'Edit daily targets', 'Settings']) {
      const style = StyleSheet.flatten(screen.getByLabelText(label).props.style);
      expect(style.backgroundColor).toBe(surface);
    }
  });

  it('turns the ring red-labelled when over the target', async () => {
    mockEntries = [entry(1, 'dinner', 'Pizza', 2500)];
    await render(<TodayScreen />);
    expect(screen.getByText('kcal over')).toBeOnTheScreen();
    expect(screen.getByText('200')).toBeOnTheScreen();
  });
});
