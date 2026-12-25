import { screen, userEvent } from '@testing-library/react-native';

import MealScreen from '@/app/meal';
import OnboardingScreen from '@/app/onboarding';
import { renderThemed as render } from '@/test/render';

const mockRouter = { push: jest.fn(), back: jest.fn(), navigate: jest.fn() };
const mockSeen = jest.fn();
const mockSave = jest.fn(async (_t: unknown) => undefined);

// A modal's title is in the header, which only a real navigator draws.
const mockTitle = jest.fn();

jest.mock('expo-router', () => ({
  Stack: { Screen: ({ options }: { options: { title: string } }) => (mockTitle(options.title), null) },
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => ({ meal: 'breakfast', date: '2026-12-20' }),
}));
jest.mock('expo-symbols', () => ({ SymbolView: () => null }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('@/db/user/client', () => ({ userDb: require('@/test/mocks').fakeDb() }));
jest.mock('@/features/diet/repo', () => ({ deleteLogEntry: jest.fn(), moveLogEntry: jest.fn() }));
jest.mock('drizzle-orm/expo-sqlite', () => ({
  useLiveQuery: () => ({
    data: [{ id: 1, meal: 'breakfast', name: 'Oatmeal', grams: 250, unit: 'g', kcal: 290, proteinG: 14, carbsG: 48, fatG: 6 }],
  }),
}));
jest.mock('@/features/onboarding/store', () => ({ markOnboardingSeen: () => mockSeen() }));
jest.mock('@/features/targets/store', () => ({ useDailyTarget: () => undefined, saveDailyTarget: (t: unknown) => mockSave(t) }));

beforeEach(() => jest.clearAllMocks());

describe('Meal sheet', () => {
  it('shows the meal, what was logged and the add buttons', async () => {
    await render(<MealScreen />);
    expect(mockTitle).toHaveBeenCalledWith('Breakfast');
    expect(screen.getByText('290 kcal · P 14 · C 48 · F 6')).toBeOnTheScreen();
    expect(screen.getByText('Oatmeal')).toBeOnTheScreen();
  });

  it('search closes the sheet and opens Foods for this meal; photo opens the camera flow', async () => {
    const user = userEvent.setup();
    await render(<MealScreen />);
    await user.press(screen.getByLabelText('Search food for Breakfast'));
    expect(mockRouter.back).toHaveBeenCalled();
    expect(mockRouter.navigate).toHaveBeenCalledWith({ pathname: '/foods', params: { meal: 'breakfast', date: '2026-12-20' } });
    await user.press(screen.getByLabelText('Add to Breakfast from a photo'));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/photo-log', params: { meal: 'breakfast', date: '2026-12-20' } });
  });
});

describe('Onboarding', () => {
  it('walks through all four pages', async () => {
    const user = userEvent.setup();
    await render(<OnboardingScreen />);
    expect(screen.getByText('Welcome to oevBody')).toBeOnTheScreen();
    await user.press(screen.getByText('Get started'));
    expect(screen.getByLabelText('Page 2 of 4')).toBeOnTheScreen();
    await user.press(screen.getByText('Next'));
    await user.press(screen.getByText('Next'));
    expect(screen.getByLabelText('Page 4 of 4')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Skip the intro')).not.toBeOnTheScreen();
  });

  it('can be skipped', async () => {
    const user = userEvent.setup();
    await render(<OnboardingScreen />);
    await user.press(screen.getByLabelText('Skip the intro'));
    expect(mockSeen).toHaveBeenCalled();
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('finishes without targets, or saves the ones typed', async () => {
    const user = userEvent.setup();
    await render(<OnboardingScreen />);
    for (const label of ['Get started', 'Next', 'Next']) await user.press(screen.getByText(label));
    await user.type(screen.getByLabelText('Calories in kcal'), '2300');
    await user.type(screen.getByLabelText('Protein in g'), '150');
    await user.type(screen.getByLabelText('Carbs in g'), '250');
    await user.type(screen.getByLabelText('Fat in g'), '70');
    await user.press(screen.getByText('Start using oevBody'));
    expect(mockSave).toHaveBeenCalledWith({ kcal: 2300, proteinG: 150, carbsG: 250, fatG: 70 });
    expect(mockSeen).toHaveBeenCalled();
  });
});
