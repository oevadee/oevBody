'use client';

import { SignIn } from 'oev-design-system/web';

import { resetPassword, signIn, signUp } from '../account/client';
import { Logo } from '../ui/icons';

/** Everything here belongs to an account, so this is all that somebody without one sees. */
export function SignInScreen() {
  return (
    <main className="oev-page oev-page-form">
      <SignIn
        app="oevBody"
        logo={<span className="logo"><Logo size={40} /></span>}
        about="Track what you eat and how you train."
        onSignIn={signIn}
        onSignUp={signUp}
        onForgot={resetPassword}
      />
    </main>
  );
}
