import { Button, Card, Segmented, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { checkLogin, resetMessages, signInMessages, signUpMessages } from '@/features/account/messages';

import { resetPassword, signIn, signUp } from '../account/client';
import { Logo } from '../ui/icons';

/** Everything here belongs to an account, so this is all that somebody without one sees. */
export function SignInPage() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);

  /** `work` answers with what to say. When it worked, the app opens in place of this page. */
  const run = async (work: () => Promise<string | null>) => {
    setBusy(true);
    setMessage(null);
    setMessage(await work());
    setBusy(false);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const wrong = checkLogin(email, password, mode === 'up');
    if (wrong) return setMessage(wrong);
    void run(async () => {
      if (mode === 'in') {
        const result = await signIn(email, password);
        return result === 'ok' ? null : signInMessages[result];
      }
      const result = await signUp(email, password);
      return result === 'ok' ? null : signUpMessages[result];
    });
  };
  const forgot = () => {
    const wrong = checkLogin(email, 'any', false); // The password does not matter here.
    if (wrong) return setMessage(wrong);
    void run(async () => resetMessages[await resetPassword(email)]);
  };
  return (
    <main className="narrow stack">
      <div className="welcome">
        <span className="brand-mark large"><Logo size={40} /></span>
        <h1 className="title">oevBody</h1>
        <p className="oev-muted">Track what you eat and how you train.</p>
      </div>
      <Card>
        <Segmented
          label="Sign in or create an account"
          options={[{ value: 'in', label: 'Sign in' }, { value: 'up', label: 'Create account' }]}
          value={mode}
          onChange={(next) => {
            setMode(next);
            setMessage(null);
          }}
        />
        <form className="stack" onSubmit={submit} noValidate>
          <TextField label="Email" type="email" autoComplete="username" value={email} onChangeText={setEmail} />
          <TextField label="Password" type="password" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={password} onChangeText={setPassword} />
          {message ? <p role="alert">{message}</p> : null}
          <Button type="submit" loading={isBusy} label={mode === 'up' ? 'Create account' : 'Sign in'} />
          {mode === 'in' ? <Button variant="quiet" disabled={isBusy} label="Forgot password?" onPress={forgot} /> : null}
        </form>
        <p className="oev-note">One account for oevBody, oevFits and oevPets.</p>
      </Card>
    </main>
  );
}
