import { act, screen, userEvent } from '@testing-library/react-native';
import { Alert } from 'react-native';

import NewFoodScreen from '@/app/food-new';
import PlanDayEditScreen from '@/app/plan-day-edit';
import RecipeEditScreen from '@/app/recipe-edit';
import TargetsScreen from '@/app/targets';
import { renderThemed as render } from '@/test/render';

const mockRouter = { push: jest.fn(), back: jest.fn() };
const mockAllow = jest.fn();
const mockSaveTarget = jest.fn(async (_t: unknown) => undefined);
const mockSavePlan = jest.fn(async (_d: number, _p: unknown) => undefined);
let mockGuard: { on: boolean; blocked: (o: { repeat: () => void }) => void };

jest.mock('expo-router', () => ({
  get router() {
    return mockRouter;
  },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ weekday: '1', id: '4' }),
  usePreventRemove: (on: boolean, blocked: (o: { repeat: () => void }) => void) => {
    mockGuard = { on, blocked };
    return mockAllow;
  },
}));
const mockDb = {}; // One object, as the real context gives: effects depend on it.
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('@/features/diet/repo', () => ({ createCustomFood: jest.fn(async () => 9) }));
jest.mock('@/features/diet/foods', () => ({
  loadRecipeTotals: async () => ({ name: 'Soup', servings: 2, totalGrams: 300, items: [{ foodKey: 'off:1', name: 'Leek', per100: null, grams: 200 }] }),
  searchLoggable: async () => [],
  resolveFood: async () => null,
}));
jest.mock('@/features/recipes/repo', () => ({ saveRecipe: jest.fn(async () => 4), validateRecipe: () => [] }));
jest.mock('@/features/targets/store', () => ({
  useDailyTarget: () => ({ id: 1, kcal: 2300, proteinG: 150, carbsG: 250, fatG: 70 }),
  saveDailyTarget: (t: unknown) => mockSaveTarget(t),
}));
jest.mock('@/features/training/repo', () => ({
  getPlanDay: async () => ({ day: { title: 'Push' }, exercises: [{ name: 'Bench press', sets: 4, reps: 6, weightKg: 80 }] }),
  savePlanDay: (d: number, p: unknown) => mockSavePlan(d, p),
  deletePlanDay: jest.fn(),
}));

beforeEach(() => jest.clearAllMocks());

describe('Unsaved changes', () => {
  it.each([
    ['New food', <NewFoodScreen key="f" />, () => screen.getByLabelText('Name')],
    ['Daily targets', <TargetsScreen key="t" />, () => screen.getByDisplayValue('2300')],
    ['Plan day', <PlanDayEditScreen key="p" />, () => screen.getByDisplayValue('Push')],
    ['Recipe', <RecipeEditScreen key="r" />, () => screen.getByDisplayValue('Soup')],
  ])('%s asks before it closes, but only after a change', async (_name, element, field) => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const repeat = jest.fn();
    await render(element);
    field(); // Loaded.
    expect(mockGuard.on).toBe(false);

    await userEvent.setup().type(field(), '1');
    expect(mockGuard.on).toBe(true);

    await act(async () => mockGuard.blocked({ repeat }));
    expect(repeat).not.toHaveBeenCalled();
    const discard = alert.mock.calls[0][2]?.find((b) => b.text === 'Discard');
    await act(async () => discard?.onPress?.());
    expect(repeat).toHaveBeenCalled();
    expect(mockGuard.on).toBe(false);
  });
});

describe('Saving', () => {
  it('saves targets from the button at the end and closes without asking', async () => {
    const user = userEvent.setup();
    await render(<TargetsScreen />);
    await user.type(screen.getByDisplayValue('150'), '5');
    await user.press(screen.getByRole('button', { name: 'Save targets' }));
    expect(mockSaveTarget).toHaveBeenCalled();
    expect(mockAllow).toHaveBeenCalled();
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('keeps the form open and hides the technical error when saving fails', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockSavePlan.mockRejectedValueOnce(new Error('SQLITE_BUSY'));
    await render(<PlanDayEditScreen />);
    await userEvent.setup().press(screen.getByRole('button', { name: 'Save plan' }));
    expect(alert).toHaveBeenCalledWith('Couldn’t save plan', expect.not.stringContaining('SQLITE'));
    expect(mockRouter.back).not.toHaveBeenCalled();
  });
});
