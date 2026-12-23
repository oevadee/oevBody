/** `offline` is any answer that says nothing about what was typed. */
export type SignInResult = 'ok' | 'wrong-password' | 'unconfirmed' | 'busy' | 'offline';
/** `confirm`: the account exists, and waits for the link in the email. */
export type SignUpResult = 'ok' | 'confirm' | 'exists' | 'weak-password' | 'bad-email' | 'busy' | 'offline';
export type ResetResult = 'sent' | 'bad-email' | 'busy' | 'offline';
export type DeleteResult = 'ok' | 'failed';

export const MIN_PASSWORD = 8;

const OFFLINE = 'No answer. Check your connection and try again.';
const BUSY = 'Too many tries. Wait a few minutes and try again.';
const BAD_EMAIL = 'This email address does not work. Check it for typing mistakes.';

export const signInMessages: Record<Exclude<SignInResult, 'ok'>, string> = {
  'wrong-password': 'The email or password is not right.',
  unconfirmed: 'Open the link in the email we sent you first.',
  busy: BUSY,
  offline: OFFLINE,
};

export const signUpMessages: Record<Exclude<SignUpResult, 'ok'>, string> = {
  confirm: 'Open the link in the email we sent you, then sign in.',
  exists: 'There is already an account with this email, maybe from oevFits or oevPets. Sign in with it.',
  'weak-password': 'Choose a password that is harder to guess.',
  'bad-email': BAD_EMAIL,
  busy: BUSY,
  offline: OFFLINE,
};

export const resetMessages: Record<ResetResult, string> = {
  sent: 'If there is an account with this email, a link to choose a new password is on its way.',
  'bad-email': BAD_EMAIL,
  busy: BUSY,
  offline: OFFLINE,
};

/** What is wrong with what was typed, or null. Only catches typing mistakes: the server decides. */
export function checkLogin(email: string, password: string, creating: boolean): string | null {
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Enter an email address, such as ana@example.com.';
  if (!password) return 'Enter your password.';
  // An old password may be shorter than the rule of today.
  return creating && password.length < MIN_PASSWORD ? `Use a password of at least ${MIN_PASSWORD} characters.` : null;
}
