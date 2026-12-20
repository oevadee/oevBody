import { chatPadding } from '../chat-layout';

const base = { headerHeight: 100, top: 0, gapBelow: 0, keyboard: 0, bottomInset: 83, tabBar: 50 };

describe('chatPadding', () => {
  it('pads below the header when the chat runs under it', () => {
    expect(chatPadding(base).top).toBe(100);
    expect(chatPadding({ ...base, top: 100 }).top).toBe(0); // already laid out below the header
  });

  it('sits on the tab bar while the keyboard is closed', () => {
    expect(chatPadding(base).bottom).toBe(83);
    expect(chatPadding({ ...base, bottomInset: 34 }).bottom).toBe(50);
    expect(chatPadding({ ...base, gapBelow: 83 }).bottom).toBe(0); // already ends above the tab bar
  });

  it('sits right on the keyboard while it is open, not keyboard plus tab bar', () => {
    expect(chatPadding({ ...base, keyboard: 336 }).bottom).toBe(336);
    expect(chatPadding({ ...base, keyboard: 336, gapBelow: 83 }).bottom).toBe(253);
  });
});
