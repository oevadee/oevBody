import { router } from 'expo-router';
import { Button, spacing, Text } from 'oev-design-system/native';
import { StyleSheet, View } from 'react-native';

import { useAccount } from '@/features/account/client';

/** Above something that needs an account. Nothing for somebody who is signed in. */
export function SignInHint({ what }: { what: string }) {
  const account = useAccount();
  if (account.status === 'off') {
    return (
      <Text variant="caption" color="danger">
        {what} isn’t connected on this build yet. See “AI coach” in the README.
      </Text>
    );
  }
  if (account.status !== 'out') return null;
  return (
    <View style={styles.hint}>
      <Text variant="caption" color="textMuted">
        {what} needs an account. One from oevFits or oevPets works too.
      </Text>
      <Button label="Sign in" variant="secondary" onPress={() => router.push('/sign-in')} />
    </View>
  );
}

const styles = StyleSheet.create({ hint: { gap: spacing.sm } });
