import { ConfirmDialog, IconButton } from 'oev-design-system/web';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

import { Icon } from './icons';
import { Problem } from './Problem';

type Props = {
  title: string;
  /** Closing then asks first. */
  isChanged?: boolean;
  onClose: () => void;
  children: ReactNode;
};

/** A sheet over the page, as the modals on the iPhone. Mount it to open it. */
export function Dialog({ title, isChanged = false, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [isAsking, setAsking] = useState(false);
  const close = () => (isChanged ? setAsking(true) : onClose());
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="oev-dialog sheet"
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault(); // The page decides, by no longer showing it.
        close();
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close(); // The backdrop: the content fills the rest.
      }}
    >
      <div className="sheet-content">
        <div className="row between">
          <h2 id={id} className="oev-heading">{title}</h2>
          <IconButton icon={<Icon name="close" />} label="Close" onPress={close} />
        </div>
        <Problem />
        {children}
        <DiscardDialog open={isAsking} onDiscard={onClose} onKeep={() => setAsking(false)} />
      </div>
    </dialog>
  );
}

/** Asks before a form with changes is left. */
export function DiscardDialog({ open, onDiscard, onKeep }: { open: boolean; onDiscard: () => void; onKeep: () => void }) {
  return (
    <ConfirmDialog
      open={open} title="Discard your changes?" message="What you typed here is not saved yet."
      cancelLabel="Keep editing" confirmLabel="Discard" destructive onConfirm={onDiscard} onCancel={onKeep}
    />
  );
}
