import { Button } from 'oev-design-system/web';

import { useData } from '../data/DataProvider';

/** Says that a change was taken back. Above the page, and in an open dialog, which covers the page. */
export function Problem() {
  const { problem, dismiss } = useData();
  if (!problem) return null;
  return (
    <div role="alert" className="oev-card problem">
      <span className="oev-error grow">{problem}</span>
      <Button small variant="quiet" label="Dismiss" onPress={dismiss} />
    </div>
  );
}
