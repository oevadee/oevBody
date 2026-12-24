import { screen, userEvent } from '@testing-library/react-native';

import PhotoLogScreen from '@/app/photo-log';
import { renderThemed as render } from '@/test/render';

const mockEstimate = jest.fn();

jest.mock('expo-router', () => ({ router: { back: jest.fn() }, useLocalSearchParams: () => ({ meal: 'lunch' }), usePreventRemove: () => jest.fn() }));
jest.mock('expo-symbols', () => ({ SymbolView: () => null }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: async () => ({ canceled: false, assets: [{ uri: 'file:///a.jpg', width: 100, height: 100 }] }),
}));
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: { manipulate: () => ({ resize: () => ({ renderAsync: async () => ({ saveAsync: async () => ({ base64: 'abc' }) }) }) }) },
}));
jest.mock('@/features/account/client', () => ({ useAccount: () => ({ status: 'in', email: 'me@example.com' }) }));
jest.mock('@/features/diet/repo', () => ({ logEstimatedFoods: jest.fn() }));
jest.mock('@/features/photo/client', () => ({ estimateFromPhoto: (...args: unknown[]) => mockEstimate(...args) }));

it('tries the same photo again after a failure', async () => {
  mockEstimate
    .mockRejectedValueOnce(new Error('No answer. Check your connection and try again.'))
    .mockResolvedValueOnce({ items: [], note: '' });
  const user = userEvent.setup();
  await render(<PhotoLogScreen />);
  await user.press(screen.getByRole('button', { name: 'Choose photo' }));
  expect(await screen.findByText(/Check your connection/)).toBeOnTheScreen();

  await user.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('No food found')).toBeOnTheScreen();
  expect(mockEstimate).toHaveBeenCalledTimes(2);
  expect(screen.queryByText('No estimate yet')).not.toBeOnTheScreen();
});
