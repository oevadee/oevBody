import { Button, Card, Settings } from 'oev-design-system/web';
import { useState } from 'react';

import { useData } from '../data/store';
import { useRouter } from '../router';
import { Icon } from '../ui/icons';
import { MacroRow } from '../ui/Macros';
import { TargetsDialog } from '../ui/TargetsDialog';

export function SettingsPage() {
  const { target } = useData();
  const { navigate } = useRouter();
  const [isEditing, setEditing] = useState(false);
  return (
    <div className="stack">
      <h1 className="title">Settings</h1>
      <Settings
        account={{
          email: null,
          signInNote: 'Sign in to see your food and training here and on your iPhone. An account from oevFits or oevPets works too.',
          onSignIn: () => navigate('/sign-in'),
        }}
        version="oevBody web 0.1.0"
      >
        <Card
          title="Daily targets"
          icon={<Icon name="target" size={18} />}
          action={<Button small variant="secondary" label={target ? 'Edit' : 'Set'} aria-label="Edit daily targets" onPress={() => setEditing(true)} />}
        >
          {target ? <MacroRow macros={target} /> : <p className="oev-muted">Set them to see how much is left each day.</p>}
        </Card>
      </Settings>
      {isEditing ? <TargetsDialog onClose={() => setEditing(false)} /> : null}
    </div>
  );
}
