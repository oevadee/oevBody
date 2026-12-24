import { usePreventRemove } from 'expo-router';
import { confirmDiscard } from 'oev-design-system/native';
import { useState } from 'react';

/**
 * Asks before a form with changes is closed, also when it is swiped down.
 * Returns `leave`, which closes it without asking: use it once the changes are saved.
 */
export function useConfirmDiscard(changed: boolean): (close: () => void) => void {
  const [leaving, setLeaving] = useState(false);
  const allow = usePreventRemove(changed && !leaving, ({ repeat }) =>
    confirmDiscard(
      'Discard your changes?',
      'What you typed here is not saved yet.',
      () => {
        setLeaving(true);
        repeat();
      },
      'Keep editing',
    ),
  );
  return (close) => {
    setLeaving(true);
    allow();
    close();
  };
}
