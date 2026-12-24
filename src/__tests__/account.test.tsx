import { act, screen, userEvent } from '@testing-library/react-native';
import { Alert } from 'react-native';

import SettingsScreen from '@/app/settings';
import SignInScreen from '@/app/sign-in';
import { SignInHint } from '@/components/sign-in-hint';
import type { AccountState } from '@/features/account/client';
import { renderThemed as render } from '@/test/render';

const mockRouter = { push: jest.fn(), back: jest.fn() };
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
jest.mock('@/features/onboarding/store', () => ({ resetOnboarding: jest.fn() }));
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

describe('Sign in', () => {
  const type = async (email: string, password: string) => {
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Email'), email);
    if (password) await user.type(screen.getByLabelText('Password'), password);
  };

  it('closes when it worked, and says what is wrong when it did not', async () => {
    mockAccount.signIn.mockResolvedValueOnce('wrong-password').mockResolvedValueOnce('ok');
    await render(<SignInScreen />);
    await press('Sign in');
    expect(screen.getByRole('alert')).toHaveTextContent(/Enter an email/);
    expect(mockAccount.signIn).not.toHaveBeenCalled();
    await type('me@example.com', 'secret');
    await press('Sign in');
    expect(screen.getByRole('alert')).toHaveTextContent(/not right/);
    expect(mockRouter.back).not.toHaveBeenCalled();
    await press('Sign in');
    expect(mockAccount.signIn).toHaveBeenLastCalledWith('me@example.com', 'secret');
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('points somebody with an account from another app to signing in', async () => {
    mockAccount.signUp.mockResolvedValue('exists');
    await render(<SignInScreen />);
    await userEvent.setup().press(screen.getByRole('radio', { name: 'Create account' }));
    await type('me@example.com', 'long enough');
    await press('Create account');
    expect(screen.getByRole('alert')).toHaveTextContent(/from oevFits or oevPets/);
  });

  it('sends a link for a forgotten password, without needing one', async () => {
    mockAccount.resetPassword.mockResolvedValue('sent');
    await render(<SignInScreen />);
    await type('me@example.com', '');
    await press('Forgot password?');
    expect(mockAccount.resetPassword).toHaveBeenCalledWith('me@example.com');
    expect(screen.getByRole('alert')).toHaveTextContent(/on its way/);
  });
});

describe('Account in Settings', () => {
  const choose = async (alert: jest.SpyInstance, text: string) =>
    act(async () => alert.mock.lastCall![2].find((choice: { text: string }) => choice.text === text).onPress());

  it('is not there without the cloud', async () => {
    mockAccount.state = { status: 'off' };
    await render(<SettingsScreen />);
    expect(screen.queryByText('Account')).toBeNull();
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
