/**
 * Padding for the coach chat so nothing hides behind the header, tab bar or keyboard.
 * iOS lets a tab screen run under its header and tab bar, so we pad by how much of each
 * actually covers the chat: `top` and `gapBelow` are where the chat sits on screen.
 */
export function chatPadding(p: {
  headerHeight: number;
  /** Chat's top edge, from the top of the screen. */
  top: number;
  /** Space between the chat's bottom edge and the bottom of the screen. */
  gapBelow: number;
  /** Keyboard height, 0 when hidden. */
  keyboard: number;
  /** Bottom safe-area inset; inside a native tab it includes the tab bar. */
  bottomInset: number;
  /** Fallback tab bar height when the inset doesn't include it. */
  tabBar: number;
}): { top: number; bottom: number } {
  const covered = p.keyboard > 0 ? p.keyboard : Math.max(p.bottomInset, p.tabBar);
  return { top: Math.max(p.headerHeight - p.top, 0), bottom: Math.max(covered - p.gapBelow, 0) };
}
