import { Button } from 'oev-design-system/web';

import { Dialog } from './Dialog';

/** Asks before an account goes, and with more than one app also how much of it. As on the iPhone. */
export function DeleteAccountDialog({ others, onDelete, onClose }: {
  /** Null when there was no answer: the server then keeps a login that another app uses. */
  others: string[] | null;
  onDelete: (everywhere: boolean) => void;
  onClose: () => void;
}) {
  const names = others?.join(' and ');
  return (
    <Dialog title="Delete your account?" onClose={onClose}>
      <p>The food, training and coach details in your account are deleted for good.</p>
      {names ? <p>You use this login for {names} too. Keep it there, or delete everything?</p> : null}
      <Button variant="danger" label={names ? 'Delete only oevBody' : 'Delete account'} onPress={() => onDelete(false)} />
      {names ? <Button variant="danger" label={`Delete ${names} too`} onPress={() => onDelete(true)} /> : null}
      <Button variant="secondary" label="Cancel" onPress={onClose} />
    </Dialog>
  );
}
