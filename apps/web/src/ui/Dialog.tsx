import { Sheet, type SheetProps } from 'oev-design-system/web';

import { Problem } from './Problem';

/** A `Sheet` that also says when a change was taken back, as it covers the page that says so. */
export function Dialog({ children, ...props }: SheetProps) {
  return (
    <Sheet {...props}>
      <Problem />
      {children}
    </Sheet>
  );
}
