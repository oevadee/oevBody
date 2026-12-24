import { IconButton } from 'oev-design-system/web';
import { useEffect, useId, useRef, type ReactNode } from 'react';

import { Icon } from './icons';
import { Problem } from './Problem';

/** A sheet over the page, as the modals on the iPhone. Mount it to open it. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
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
        onClose();
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose(); // The backdrop: the content fills the rest.
      }}
    >
      <div className="sheet-content">
        <div className="row between">
          <h2 id={id} className="sheet-title">{title}</h2>
          <IconButton icon={<Icon name="close" />} label="Close" onPress={onClose} />
        </div>
        <Problem />
        {children}
      </div>
    </dialog>
  );
}
