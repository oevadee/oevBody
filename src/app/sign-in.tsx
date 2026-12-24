import { router } from 'expo-router';
import { Button, Screen, Segmented, spacing, Text } from 'oev-design-system/native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Input } from '@/components/input';
import { resetPassword, signIn, signUp } from '@/features/account/client';
import { checkLogin, resetMessages, signInMessages, signUpMessages } from '@/features/account/messages';

type Mode = 'in' | 'up';

/** Modal: sign in, or make the account that oevFits and oevPets use too. */
export default function SignInScreen() {
  const [mode, setMode] = useState<Mode>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<string | null>) => {
    setBusy(true);
    setMessage(null);
    const said = await work();
    setBusy(false);
    if (said === null) router.back();
    else setMessage(said);
  };

  const submit = () => {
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
    // The password does not matter here.
    const wrong = checkLogin(email, 'any', false);
    if (wrong) return setMessage(wrong);
    void run(async () => resetMessages[await resetPassword(email)]);
  };

  return (
    <Screen scroll style={styles.content}>
      <Text color="textMuted">
        One account for oevBody, oevFits and oevPets. It keeps your food and training the same here and on the web, and
        the AI coach and photo logging need it.
      </Text>
      <Segmented
        label="Sign in or create an account"
        options={[
          { value: 'in', label: 'Sign in' },
          { value: 'up', label: 'Create account' },
        ]}
        value={mode}
        onChange={(next) => (setMode(next), setMessage(null))}
      />
      <Input
        value={email}
        onChangeText={setEmail}
        placeholder="Email"
        accessibilityLabel="Email"
        keyboardType="email-address"
        textContentType="username"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Input
        value={password}
        onChangeText={setPassword}
        placeholder="Password"
        accessibilityLabel="Password"
        secureTextEntry
        textContentType={mode === 'up' ? 'newPassword' : 'password'}
        autoCapitalize="none"
        autoCorrect={false}
        onSubmitEditing={submit}
      />
      {message ? <Text accessibilityRole="alert">{message}</Text> : null}
      <Button label={mode === 'up' ? 'Create account' : 'Sign in'} loading={busy} onPress={submit} />
      {mode === 'in' ? <Button label="Forgot password?" variant="quiet" disabled={busy} onPress={forgot} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { gap: spacing.md } });
