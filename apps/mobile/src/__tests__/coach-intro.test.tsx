import { screen, userEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { CoachIntro } from '@/components/coach-intro';
import { renderThemed as render } from '@/test/render';

let mockKeyboard = 0;

jest.mock('expo-symbols', () => ({ SymbolView: () => null }));
jest.mock('expo-router/react-navigation', () => ({ useHeaderHeight: () => 100 }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 47, bottom: 83, left: 0, right: 0 }) }));
jest.mock('@/hooks/use-keyboard-height', () => ({ useKeyboardHeight: () => mockKeyboard }));
jest.mock('@/features/coach/client', () => ({ askCoach: jest.fn() }));
jest.mock('@/features/account/client', () => ({ useAccount: () => ({ status: 'in', email: 'me@example.com' }) }));
jest.mock('@/features/coach/repo', () => ({ acceptCoachPlan: jest.fn(), buildCoachRequest: jest.fn() }));

const inputArea = () => screen.getByPlaceholderText(/Build muscle/).parent!.parent!;

beforeEach(() => {
  mockKeyboard = 0;
});

describe('Coach intro chat', () => {
  it('starts below the header, with the first question and quick answers', async () => {
    await render(<CoachIntro />);
    expect(screen.getByText(/What’s your main goal/)).toBeOnTheScreen();
    expect(screen.getByText('1 of 8')).toBeOnTheScreen();
    const scroll = screen.getByTestId('coach-chat');
    expect(StyleSheet.flatten(scroll.props.contentContainerStyle).paddingTop).toBe(116); // 100 header + 16
  });

  it('answers with a chip and moves to the next question', async () => {
    const user = userEvent.setup();
    await render(<CoachIntro />);
    await user.press(screen.getByText('Get stronger'));
    expect(screen.getByText('Get stronger')).toBeOnTheScreen(); // now as my bubble
    expect(screen.getByText('How old are you?')).toBeOnTheScreen();
    expect(screen.getByText('2 of 8')).toBeOnTheScreen();
  });

  it('checks typed answers and asks again when one is invalid', async () => {
    const user = userEvent.setup();
    await render(<CoachIntro />);
    await user.press(screen.getByText('Build muscle'));
    await user.type(screen.getByPlaceholderText('Age'), 'abc');
    await user.press(screen.getByLabelText('Send'));
    expect(screen.getByText('2 of 8')).toBeOnTheScreen();
    await user.type(screen.getByPlaceholderText('Age'), '27');
    await user.press(screen.getByLabelText('Send'));
    expect(screen.getByText('How tall are you, in cm?')).toBeOnTheScreen();
  });

  it('keeps the input on the tab bar, then right on the keyboard', async () => {
    const { rerender } = await render(<CoachIntro />);
    expect(StyleSheet.flatten(inputArea().props.style).paddingBottom).toBe(91); // 83 tab bar + 8
    mockKeyboard = 336;
    await rerender(<CoachIntro />);
    expect(StyleSheet.flatten(inputArea().props.style).paddingBottom).toBe(344); // keyboard + 8, no tab bar on top
  });
});
