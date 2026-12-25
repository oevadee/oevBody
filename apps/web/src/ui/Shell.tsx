'use client';

import { Loading, TopBar } from 'oev-design-system/web';
import type { ReactNode } from 'react';

import { useSession } from '../account/client';
import { PersonProvider, usePerson } from '../account/person';
import { DataProvider } from '../data/DataProvider';
import { SignInScreen } from '../screens/SignIn';

import { Logo } from './icons';
import { Problem } from './Problem';
import { useRouter } from './router';

/** The tabs of the iPhone, in the same order. */
const PLACES = [
  { href: '/', label: 'Today', also: ['/photo'] },
  { href: '/foods', label: 'Foods', also: ['/recipe'] },
  { href: '/train', label: 'Train' },
];

/**
 * Around every page: the bar and the data of the person, or the sign-in. The session is in this browser only, so the
 * server sends the loading state and never sees anybody's data. It stays when another page opens.
 */
export function Shell({ children }: { children: ReactNode }) {
  const session = useSession();
  if (session === undefined) return <Loading />;
  if (session === null) return <SignInScreen />;
  return (
    <PersonProvider key={session.user.id} userId={session.user.id} email={session.user.email ?? ''}>
      <Bar />
      <main>
        <DataProvider>
          <Problem />
          {children}
        </DataProvider>
      </main>
    </PersonProvider>
  );
}

function Bar() {
  const { path } = useRouter();
  const { person } = usePerson();
  return <TopBar app="oevBody" logo={<Logo />} places={PLACES} path={path} person={person} profileHref="/settings" />;
}
