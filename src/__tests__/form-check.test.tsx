import { render, screen, userEvent } from '@testing-library/react-native';
import { palettes, ThemeProvider } from 'oev-design-system/native';
import { StyleSheet } from 'react-native';

import FormCheckScreen from '@/app/form-check';

const mockCamera = jest.fn();

jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
  Stack: { Screen: () => null, Toolbar: Object.assign(() => null, { Button: () => null }) },
  useLocalSearchParams: () => ({ sessionId: '7', exercise: 'Back squat', weight: '100' }),
}));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: () => {} }));
jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn() }));
jest.mock('expo-image-picker', () => ({ requestCameraPermissionsAsync: async () => ({ granted: true }) }));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@/features/training/repo', () => ({ logSet: jest.fn() }));
jest.mock('../../modules/pose-camera', () => ({
  PoseCameraView: (props: object) => {
    mockCamera(props);
    return null;
  },
}));

const pinkLight = { read: () => ({ accentTheme: 'hotPink', preference: 'light' }), write: jest.fn() };

it('keeps the neutral dark colors over the camera, whatever the theme', async () => {
  await render(
    <ThemeProvider storage={pinkLight}>
      <FormCheckScreen />
    </ThemeProvider>,
  );
  expect(mockCamera).toHaveBeenLastCalledWith(expect.objectContaining({ skeletonColor: palettes.dark.accentText, facing: 'front' }));
  expect(StyleSheet.flatten(screen.getByLabelText('Log 0 reps of Back squat').props.style).backgroundColor).toBe(palettes.dark.accent);
  expect(StyleSheet.flatten(screen.getByDisplayValue('100').props.style).color).toBe(palettes.dark.text);

  await userEvent.setup().press(screen.getByRole('button', { name: 'Use back camera' }));
  expect(mockCamera).toHaveBeenLastCalledWith(expect.objectContaining({ facing: 'back' }));
});
