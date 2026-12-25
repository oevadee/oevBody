import { useEffect, useState } from 'react';
import { Keyboard, LayoutAnimation, type KeyboardEvent } from 'react-native';

/**
 * Height of the on-screen keyboard from the bottom of the screen (0 when hidden).
 * Changes are animated with the keyboard's own curve, so views padded by it move with the keyboard.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const update = (e: KeyboardEvent, next: number) => {
      LayoutAnimation.configureNext(LayoutAnimation.create(e.duration || 250, LayoutAnimation.Types.keyboard, LayoutAnimation.Properties.opacity));
      setHeight(next);
    };
    const show = Keyboard.addListener('keyboardWillShow', (e) => update(e, e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardWillHide', (e) => update(e, 0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return height;
}
