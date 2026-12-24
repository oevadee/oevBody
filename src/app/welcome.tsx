import { router } from 'expo-router';

import { AccountSignIn } from '@/features/account/sign-in';
import { hasSeenOnboarding, markWelcomeSeen } from '@/features/onboarding/store';

/** Once, before anything else: signing in brings the theme, the name and the picture of the other apps. */
export default function WelcomeScreen() {
  const go = () => {
    markWelcomeSeen();
    if (hasSeenOnboarding()) router.back();
    else router.replace('/onboarding');
  };
  return <AccountSignIn onDone={go} onSkip={go} />;
}
