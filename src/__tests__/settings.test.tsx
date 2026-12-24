import { render, screen, userEvent } from '@testing-library/react-native';
import { ThemeProvider } from 'oev-design-system/native';

import SettingsScreen from '@/app/settings';

const mockRouter = { push: jest.fn(), back: jest.fn() };
const mockReset = jest.fn();

jest.mock('expo-router', () => ({
  get router() {
    return mockRouter;
  },
}));
jest.mock('@/features/sync/run', () => ({ useSyncStatus: () => 'synced', forgetAccount: jest.fn() }));
jest.mock('@/features/account/client', () => ({ useAccount: () => ({ status: 'off' }) }));
jest.mock('@/features/onboarding/store', () => ({ resetOnboarding: () => mockReset() }));

const write = jest.fn();
const storage = { read: () => ({ accentTheme: 'cobalt', preference: 'dark' }), write };

beforeEach(() => jest.clearAllMocks());

const open = () =>
  render(
    <ThemeProvider storage={storage}>
      <SettingsScreen />
    </ThemeProvider>,
  );

describe('Settings', () => {
  it('shows the saved choice and saves a new one', async () => {
    const user = userEvent.setup();
    await open();
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Cobalt' })).toBeChecked();

    await user.press(screen.getByRole('radio', { name: 'Light' }));
    expect(write).toHaveBeenLastCalledWith({ preference: 'light' });

    await user.press(screen.getByRole('radio', { name: 'Hot Pink' }));
    expect(write).toHaveBeenLastCalledWith({ accentTheme: 'hotPink' });
  });

  it('shows the intro again', async () => {
    const user = userEvent.setup();
    await open();
    await user.press(screen.getByLabelText('Show the app intro again'));
    expect(mockReset).toHaveBeenCalled();
    expect(mockRouter.push).toHaveBeenCalledWith('/onboarding');
  });
});
