import { render, screen, userEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import TrainScreen from '@/app/(tabs)/train/index';
import { Themes } from '@/constants/theme';
import type { FakeQuery } from '@/test/mocks';
import { weekdayOf } from '@/features/training/plan';
import { dayKey } from '@/lib/date';

const mockRouter = { push: jest.fn() };
const today = weekdayOf(dayKey());
let mockProfile: object | null = { goal: 'Build muscle' };

jest.mock('expo-router', () => ({
  get router() {
    return mockRouter;
  },
  Stack: { Screen: () => null },
}));
jest.mock('expo-symbols', () => ({ SymbolView: () => null }));
jest.mock('@/hooks/use-theme', () => ({ useTheme: () => require('@/constants/theme').Themes.ultraviolet.dark }));
jest.mock('@/db/user/client', () => ({ userDb: require('@/test/mocks').fakeDb() }));
jest.mock('@/features/coach/repo', () => ({ useCoachProfile: () => mockProfile }));
jest.mock('@/components/coach-intro', () => ({
  CoachIntro: () => require('react').createElement(require('react-native').Text, null, 'INTRO'),
}));
jest.mock('@/features/training/repo', () => ({ startWorkout: jest.fn(async () => 7) }));
jest.mock('drizzle-orm/expo-sqlite', () => ({
  useLiveQuery: (q: FakeQuery) => {
    const { weekdayOf: wd } = require('@/features/training/plan');
    const { dayKey: dk } = require('@/lib/date');
    const t = wd(dk());
    if (q.table === 'plan_day') return { data: [{ weekday: t, title: 'Legs', count: 2 }] };
    if (q.table === 'plan_exercise')
      return {
        data: [
          { name: 'Back squat', sets: 4, reps: 6, weightKg: 100 },
          { name: 'Leg curl', sets: 3, reps: 12, weightKg: null },
        ],
      };
    if (q.table === 'workout_session' && !q.fields.includes('title')) return { data: [] };
    if (q.table === 'workout_session')
      return { data: [{ id: 3, date: '2026-12-18', title: 'Push day', finishedAt: new Date(), sets: 18, volume: 4250 }] };
    throw new Error(`unexpected query on ${q.table}`);
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockProfile = { goal: 'Build muscle' };
});

describe('Train tab', () => {
  it('shows the coach intro until there is a profile', async () => {
    mockProfile = null;
    await render(<TrainScreen />);
    expect(screen.getByText('INTRO')).toBeOnTheScreen();
  });

  it('shows today’s workout, the week strip and recent workouts', async () => {
    await render(<TrainScreen />);
    expect(screen.getAllByText('Legs')).toHaveLength(2); // today's title and its day in the week strip
    expect(screen.getByText('Back squat')).toBeOnTheScreen();
    expect(screen.getByText('4 × 6 · 100 kg')).toBeOnTheScreen();
    expect(screen.getAllByText('Rest')).toHaveLength(6);
    expect(screen.getByText('18 sets · 4,250 kg')).toBeOnTheScreen();
  });

  it('navigates from every button', async () => {
    const user = userEvent.setup();
    await render(<TrainScreen />);
    await user.press(screen.getByLabelText('Ask the AI coach'));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/coach');
    await user.press(screen.getByLabelText(/^Edit Monday/));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/plan-day-edit', params: { weekday: 1 } });
    await user.press(screen.getByText('Push day'));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/train/[id]', params: { id: 3 } });
    await user.press(screen.getByText('Start workout'));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/train/[id]', params: { id: 7 } });
  });

  it('offers the camera form check when today has squats', async () => {
    const user = userEvent.setup();
    await render(<TrainScreen />);
    await user.press(screen.getByLabelText(/form with the camera/));
    expect(mockRouter.push).toHaveBeenLastCalledWith({
      pathname: '/form-check',
      params: { sessionId: '7', exercise: 'Back squat', weight: '100' },
    });
  });

  it('keeps card and button colors', async () => {
    await render(<TrainScreen />);
    const t = Themes.ultraviolet.dark;
    expect(StyleSheet.flatten(screen.getByLabelText('Ask the AI coach').props.style).backgroundColor).toBe(t.accent);
    const todayPill = screen.getAllByLabelText(/^Edit /)[today - 1];
    expect(StyleSheet.flatten(todayPill.props.style).backgroundColor).toBe(t.accent);
  });
});
