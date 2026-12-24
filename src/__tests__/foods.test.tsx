import { screen, userEvent, waitFor } from '@testing-library/react-native';

import FoodSearchScreen from '@/app/(tabs)/foods/index';
import { renderThemed as render } from '@/test/render';

const mockRouter = { push: jest.fn(), navigate: jest.fn() };
const mockSearch = jest.fn();

jest.mock('expo-router', () => ({
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => ({ meal: 'lunch' }),
}));
const mockDb = {}; // One object, as the real context gives: effects depend on it.
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('@/features/diet/foods', () => ({ searchLoggable: (...args: unknown[]) => mockSearch(...args) }));

const type = async (text: string) => userEvent.setup().type(screen.getByPlaceholderText(/Search foods/), text);

beforeEach(() => {
  jest.clearAllMocks();
  mockSearch.mockResolvedValue([]);
});

describe('Foods', () => {
  it('opens a hit for the chosen meal, and has buttons for recipes and a new food', async () => {
    mockSearch.mockResolvedValue([{ key: 'off:1', name: 'Skyr', subtitle: '62 kcal' }]);
    const user = userEvent.setup();
    await render(<FoodSearchScreen />);
    await user.press(await screen.findByText('Skyr'));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/foods/[key]', params: { key: 'off:1', meal: 'lunch' } });
    await user.press(screen.getByRole('button', { name: 'Your recipes' }));
    expect(mockRouter.navigate).toHaveBeenLastCalledWith('/foods/recipes');
    await user.press(screen.getByRole('button', { name: 'Add your own food' }));
    expect(mockRouter.navigate).toHaveBeenLastCalledWith('/food-new');
  });

  it('offers to add a food that is not there', async () => {
    await render(<FoodSearchScreen />);
    await type('xyz');
    expect(await screen.findByText('No foods match “xyz”')).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole('button', { name: 'Add a food' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/food-new');
  });

  it('says so when the search fails, and tries again', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockSearch.mockRejectedValueOnce(new Error('no such table'));
    await render(<FoodSearchScreen />);
    await userEvent.setup().press(await screen.findByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.queryByText('Search did not work')).not.toBeOnTheScreen());
    expect(mockSearch).toHaveBeenCalledTimes(2);
  });
});
