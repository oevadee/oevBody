import { act, screen, userEvent } from '@testing-library/react-native';
import { Alert } from 'react-native';

import SettingsScreen from '@/app/settings';
import SignInScreen from '@/app/sign-in';
import WelcomeScreen from '@/app/welcome';
import { SignInHint } from '@/components/sign-in-hint';
import type { AccountState } from '@/features/account/client';
import { renderThemed as render } from '@/test/render';

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn() };
const mockAccount = {
  state: { status: 'out' } as AccountState,
  signIn: jest.fn(),
  signUp: jest.fn(),
  resetPassword: jest.fn(),
  signOut: jest.fn(),
  otherApps: jest.fn(),
  deleteAccount: jest.fn(),
};
jest.mock('expo-router', () => ({
  get router() {
    return mockRouter;
  },
}));
const mockForget = jest.fn();
jest.mock('@/features/sync/run', () => ({ useSyncStatus: () => 'synced', forgetAccount: () => mockForget() }));
const mockOnboarding = { hasSeenOnboarding: jest.fn(), markWelcomeSeen: jest.fn() };
jest.mock('@/features/onboarding/store', () => ({
  hasSeenOnboarding: () => mockOnboarding.hasSeenOnboarding(),
  markWelcomeSeen: () => mockOnboarding.markWelcomeSeen(),
}));
jest.mock('@/features/account/profile', () => ({ usePerson: () => null, changeProfile: jest.fn() }));
jest.mock('@/features/targets/store', () => ({ useDailyTarget: () => undefined }));
jest.mock('@/features/account/client', () => ({
  useAccount: () => mockAccount.state,
  signIn: (...args: unknown[]) => mockAccount.signIn(...args),
  signUp: (...args: unknown[]) => mockAccount.signUp(...args),
  resetPassword: (...args: unknown[]) => mockAccount.resetPassword(...args),
  signOut: () => mockAccount.signOut(),
  otherApps: () => mockAccount.otherApps(),
  deleteAccount: (...args: unknown[]) => mockAccount.deleteAccount(...args),
}));

const press = (name: string) => userEvent.setup().press(screen.getByRole('button', { name }));

beforeEach(() => {
  jest.clearAllMocks();
  mockAccount.state = { status: 'out' };
});

const fill = async () => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Email'), 'me@example.com');
  await user.type(screen.getByLabelText('Password'), 'secret');
};

describe('Sign in', () => {
  it('closes when it worked, and stays when it did not', async () => {
    mockAccount.signIn.mockResolvedValueOnce('wrong-password').mockResolvedValueOnce('ok');
    await render(<SignInScreen />);
    await fill();
    await press('Sign in');
    expect(screen.getByRole('alert')).toHaveTextContent(/not right/);
    expect(mockRouter.back).not.toHaveBeenCalled();
    await press('Sign in');
    expect(mockAccount.signIn).toHaveBeenLastCalledWith('me@example.com', 'secret');
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it('comes before the intro for somebody new, and can wait', async () => {
    mockOnboarding.hasSeenOnboarding.mockReturnValue(false);
    await render(<WelcomeScreen />);
    await press('Not now');
    expect(mockOnboarding.markWelcomeSeen).toHaveBeenCalled();
    expect(mockRouter.replace).toHaveBeenCalledWith('/onboarding');
  });

  it('goes straight to the app for somebody who knows the intro', async () => {
    mockOnboarding.hasSeenOnboarding.mockReturnValue(true);
    mockAccount.signIn.mockResolvedValue('ok');
    await render(<WelcomeScreen />);
    await fill();
    await press('Sign in');
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });
});

describe('Account in Settings', () => {
  const choose = async (alert: jest.SpyInstance, text: string) =>
    act(async () => alert.mock.lastCall![2].find((choice: { text: string }) => choice.text === text).onPress());

  it('offers to sign in to somebody who is signed out', async () => {
    await render(<SettingsScreen />);
    expect(screen.getByText(/the same theme, name and picture/)).toBeOnTheScreen();
    await press('Sign in');
    expect(mockRouter.push).toHaveBeenCalledWith('/sign-in');
  });

  it('deletes only after asking, and says when it could not', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockAccount.state = { status: 'in', id: 'me', email: 'me@example.com' };
    mockAccount.otherApps.mockResolvedValue([]);
    mockAccount.deleteAccount.mockResolvedValue('failed');
    await render(<SettingsScreen />);
    await press('Delete account');
    expect(mockAccount.deleteAccount).not.toHaveBeenCalled();
    await choose(alert, 'Delete account');
    expect(mockAccount.deleteAccount).toHaveBeenCalledWith(false);
    expect(screen.getByText(/was not deleted/)).toBeOnTheScreen();
    expect(mockForget).not.toHaveBeenCalled();
    expect(screen.getByText(/up to date/)).toBeOnTheScreen();
  });

  it('lets a login stay for other apps, or go everywhere', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockAccount.state = { status: 'in', id: 'me', email: 'me@example.com' };
    mockAccount.otherApps.mockResolvedValue(['oevFits', 'oevPets']);
    mockAccount.deleteAccount.mockResolvedValue('ok');
    await render(<SettingsScreen />);
    await press('Delete account');
    await choose(alert, 'Delete only oevBody');
    expect(mockAccount.deleteAccount).toHaveBeenLastCalledWith(false);
    expect(mockForget).toHaveBeenCalledTimes(1);
    await press('Delete account');
    await choose(alert, 'Delete oevFits and oevPets too');
    expect(mockAccount.deleteAccount).toHaveBeenLastCalledWith(true);
  });
});

it('the coach asks to sign in, and only when nobody is', async () => {
  const view = await render(<SignInHint what="The coach" />);
  await press('Sign in');
  expect(mockRouter.push).toHaveBeenCalledWith('/sign-in');
  mockAccount.state = { status: 'in', id: 'me', email: 'me@example.com' };
  await view.unmount();
  await render(<SignInHint what="The coach" />);
  expect(screen.queryByText(/needs an account/)).toBeNull();
});
