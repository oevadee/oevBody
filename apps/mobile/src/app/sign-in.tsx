import { router } from 'expo-router';

import { AccountSignIn } from '@/features/account/sign-in';

/** Opened from the profile, Settings, the coach or photo logging. */
export default function SignInScreen() {
  return <AccountSignIn onDone={() => router.back()} onCancel={() => router.back()} />;
}
