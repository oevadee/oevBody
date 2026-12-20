import Storage from 'expo-sqlite/kv-store';

const KEY = 'onboarding-seen';

/** Whether the first-launch walkthrough has been shown (finished or skipped). */
export function hasSeenOnboarding(): boolean {
  return Storage.getItemSync(KEY) === '1';
}

export function markOnboardingSeen() {
  Storage.setItemSync(KEY, '1');
}

/** Settings → Show intro again. */
export function resetOnboarding() {
  Storage.removeItemSync(KEY);
}
