import { Button, Card, TextField } from 'oev-design-system/web';
import type { FormEvent } from 'react';

import { useRouter } from '../router';
import { Logo } from '../ui/icons';

/** The look only, until the account is connected. Its boxes are off, so that nobody types a real password. */
export function SignInPage() {
  const { navigate } = useRouter();
  const enter = (event: FormEvent) => {
    event.preventDefault();
    navigate('/');
  };
  return (
    <main className="narrow stack">
      <div className="welcome">
        <span className="brand-mark large"><Logo size={40} /></span>
        <h1 className="title">oevBody</h1>
        <p className="oev-muted">Your food and training, here and on your iPhone.</p>
      </div>
      <Card>
        <form className="stack" onSubmit={enter}>
          <TextField label="Email" type="email" autoComplete="username" disabled />
          <TextField label="Password" type="password" autoComplete="current-password" disabled />
          <Button type="submit" label="Sign in" />
        </form>
        <p className="oev-note">One account works in every oev app.</p>
      </Card>
    </main>
  );
}
