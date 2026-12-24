import Storage from 'expo-sqlite/kv-store';

const INTRO = 'onboarding-seen';
const WELCOME = 'welcome-seen';

/** Whether the first-launch walkthrough has been shown (finished or skipped). */
export const hasSeenOnboarding = () => Storage.getItemSync(INTRO) === '1';
export const markOnboardingSeen = () => Storage.setItemSync(INTRO, '1');

/** Whether this phone was signed in once, or was asked to. */
export const hasSeenWelcome = () => Storage.getItemSync(WELCOME) === '1';
export const markWelcomeSeen = () => Storage.setItemSync(WELCOME, '1');
