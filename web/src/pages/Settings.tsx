import { Button, Card, Profile, ProfileForm, Settings } from 'oev-design-system/web';
import { useState } from 'react';

import { dayKey } from '@/lib/date';
import { streak } from '@/lib/streak';

import { deleteAccount, otherApps, signOut } from '../account/client';
import { usePerson } from '../account/person';
import { usePicture } from '../account/picture';
import { useData } from '../data/DataProvider';
import { DeleteAccountDialog } from '../ui/DeleteAccountDialog';
import { Icon } from '../ui/icons';
import { MacroRow } from '../ui/Macros';
import { TargetsDialog } from '../ui/TargetsDialog';

export function SettingsPage({ email }: { email: string }) {
  const { targetOn, workouts, entries } = useData();
  const { person, save } = usePerson();
  const photo = usePicture();
  const today = dayKey();
  const target = targetOn(today);
  const days = new Set(entries.map(({ date }) => date));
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
      <h1 className="title">Profile and settings</h1>
      <Profile
        person={person}
        stats={[
          { label: 'Workouts', value: workouts.filter(({ finished }) => finished).length },
          { label: 'Days logged', value: days.size },
          { label: 'Day streak', value: streak(days, today) },
        ]}
        photo={photo}
        form={<ProfileForm name={person?.name} username={person?.username} onSave={save} />}
      />
      <Settings
        profile={
          person?.username ? (
            <Card title="Profile" icon={<Icon name="person" size={18} />}>
              <ProfileForm name={person.name} username={person.username} onSave={save} />
            </Card>
          ) : null
        }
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
