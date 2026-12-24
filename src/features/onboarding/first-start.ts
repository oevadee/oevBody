import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useAccount } from '@/features/account/client';

import { hasSeenOnboarding, hasSeenWelcome, markWelcomeSeen } from './store';

/** Asks to sign in, then shows the intro, each once. Somebody who updates and is signed out is asked too. */
export function useFirstStart(): void {
  const router = useRouter();
  const { status } = useAccount();
  const isDone = useRef(false);
  useEffect(() => {
    if (status === 'loading') return;
    // Without a connection an old session can look signed out. That person has been here before.
    if (status === 'in') markWelcomeSeen();
    if (isDone.current) return;
    isDone.current = true;
    if (!hasSeenWelcome()) router.push('/welcome');
    else if (!hasSeenOnboarding()) router.push('/onboarding');
  }, [router, status]);
}
