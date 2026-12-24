import { Button, Card, Settings } from 'oev-design-system/web';
import { useState } from 'react';

import { dayKey } from '@/lib/date';

import { deleteAccount, otherApps, signOut } from '../account/client';
import { useData } from '../data/DataProvider';
import { DeleteAccountDialog } from '../ui/DeleteAccountDialog';
import { Icon } from '../ui/icons';
import { MacroRow } from '../ui/Macros';
import { TargetsDialog } from '../ui/TargetsDialog';

export function SettingsPage({ email }: { email: string }) {
  const target = useData().targetOn(dayKey());
  const [isEditing, setEditing] = useState(false);
  const [busy, setBusy] = useState<'signing-out' | 'deleting' | null>(null);
  const [hasFailed, setFailed] = useState(false);
  /** Set while the question is open. */
  const [question, setQuestion] = useState<{ others: string[] | null } | null>(null);

  const leave = async () => {
    setBusy('signing-out');
    await signOut();
  };
  const askToDelete = async () => {
    setFailed(false);
    setBusy('deleting');
    setQuestion({ others: await otherApps() });
    setBusy(null);
  };
  const remove = async (everywhere: boolean) => {
    setQuestion(null);
    setBusy('deleting');
    if ((await deleteAccount(everywhere)) === 'ok') return; // Signed out: this page is gone.
    setBusy(null);
    setFailed(true);
  };
  return (
    <div className="stack">
      <h1 className="title">Settings</h1>
      <Settings
        account={{
          email,
          onSignOut: () => void leave(),
          onDelete: () => void askToDelete(),
          busy,
          problem: hasFailed ? 'Your account was not deleted. Check your connection and try again.' : null,
        }}
        version="oevBody web 0.1.0"
      >
        <Card
          title="Daily targets"
          icon={<Icon name="target" size={18} />}
          action={<Button small variant="secondary" label={target ? 'Edit' : 'Set'} aria-label={target ? 'Edit daily targets' : 'Set daily targets'} onPress={() => setEditing(true)} />}
        >
          {target ? <MacroRow macros={target} /> : <p className="oev-muted">Set them to see how much is left each day.</p>}
        </Card>
      </Settings>
      {isEditing ? <TargetsDialog onClose={() => setEditing(false)} /> : null}
      {question ? <DeleteAccountDialog others={question.others} onDelete={(everywhere) => void remove(everywhere)} onClose={() => setQuestion(null)} /> : null}
    </div>
  );
}
