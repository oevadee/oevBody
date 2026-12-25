import { EmptyState, Loading, TopBar } from 'oev-design-system/web';

import { useSession } from './account/client';
import { PersonProvider, usePerson } from './account/person';
import { DataProvider } from './data/DataProvider';
import { CoachPage } from './pages/Coach';
import { FoodPage } from './pages/Food';
import { FoodsPage } from './pages/Foods';
import { PhotoPage } from './pages/Photo';
import { RecipePage } from './pages/Recipe';
import { SettingsPage } from './pages/Settings';
import { SignInPage } from './pages/SignIn';
import { TodayPage } from './pages/Today';
import { TrainPage } from './pages/Train';
import { WorkoutPage } from './pages/Workout';
import { useRouter } from './router';
import { Logo } from './ui/icons';
import { Problem } from './ui/Problem';

/** The tabs of the iPhone, in the same order. */
const PLACES = [
  { href: '/', label: 'Today', also: ['/photo'] },
  { href: '/foods', label: 'Foods', also: ['/recipe'] },
  { href: '/train', label: 'Train' },
];

export function App() {
  const session = useSession();
  if (session === undefined) return <Loading />;
  if (session === null) return <SignInPage />;
  return (
    <PersonProvider key={session.user.id} userId={session.user.id}>
      <Bar />
      <main>
        <DataProvider>
          <Problem />
          <Page email={session.user.email ?? ''} />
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

function Page({ email }: { email: string }) {
  const { path, navigate } = useRouter();
  const [, place, id] = path.split('/');
  if (path === '/') return <TodayPage />;
  if (path === '/foods') return <FoodsPage />;
  if (place === 'foods' && id) return <FoodPage key={id} foodKey={decodeURIComponent(id)} />;
  if (place === 'recipe') return <RecipePage key={id} id={id} />;
  if (path === '/photo') return <PhotoPage />;
  if (path === '/train') return <TrainPage />;
  if (path === '/train/coach') return <CoachPage />;
  if (place === 'train' && id) return <WorkoutPage key={id} id={id} />;
  if (path === '/settings') return <SettingsPage email={email} />;
  return <EmptyState title="This page does not exist" body="The link may be old." action={{ label: 'Go to Today', onPress: () => navigate('/') }} />;
}
