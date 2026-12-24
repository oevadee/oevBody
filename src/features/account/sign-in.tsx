import { SignIn, type SignInProps } from 'oev-design-system/native';

import { resetPassword, signIn, signUp } from './client';

/** The sign-in screen of every oev app, with what an account brings here. */
export function AccountSignIn(props: Pick<SignInProps, 'onDone' | 'onCancel' | 'onSkip'>) {
  return (
    <SignIn
      app="oevBody"
      about="Keeps your food and training the same here and on the web. The AI coach and photo logging need it too."
      onSignIn={signIn}
      onSignUp={signUp}
      onForgot={resetPassword}
      {...props}
    />
  );
}
