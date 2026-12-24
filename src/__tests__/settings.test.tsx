import { render, screen, userEvent } from '@testing-library/react-native';
import { ThemeProvider } from 'oev-design-system/native';

import SettingsScreen from '@/app/settings';

const mockSave = jest.fn();
const mockRouter = { push: jest.fn(), back: jest.fn() };

jest.mock('expo-router', () => ({
  get router() {
    return mockRouter;
  },
}));
jest.mock('@/features/sync/run', () => ({ useSyncStatus: () => 'synced', forgetAccount: jest.fn() }));
jest.mock('@/features/account/client', () => ({ useAccount: () => ({ status: 'out' }) }));
jest.mock('@/features/account/profile', () => ({
  usePerson: () => ({ id: 'me', name: 'Ana', username: 'ana' }),
  changeProfile: (profile: object) => mockSave(profile),
}));
jest.mock('@/features/targets/store', () => ({ useDailyTarget: () => ({ kcal: 2300, proteinG: 150, carbsG: 250, fatG: 70 }) }));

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
    expect(mockRouter.push).toHaveBeenCalledWith('/onboarding');
  });

  it('changes the name that every app shares', async () => {
    const user = userEvent.setup();
    mockSave.mockResolvedValue('ok');
    await open();
    expect(screen.getByLabelText('Username')).toHaveDisplayValue('ana');
    await user.type(screen.getByLabelText('Name'), ' B');
    await user.press(screen.getByRole('button', { name: 'Save' }));
    expect(mockSave).toHaveBeenCalledWith({ name: 'Ana B', username: 'ana' });
  });

  it('shows the daily targets, and opens them', async () => {
    const user = userEvent.setup();
    await open();
    expect(screen.getByText('150 g')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Edit daily targets' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/targets');
  });
});
