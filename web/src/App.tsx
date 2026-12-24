import { EmptyState } from 'oev-design-system/web';

import { CoachPage } from './pages/Coach';
import { FoodPage } from './pages/Food';
import { FoodsPage } from './pages/Foods';
import { SettingsPage } from './pages/Settings';
import { SignInPage } from './pages/SignIn';
import { TodayPage } from './pages/Today';
import { TrainPage } from './pages/Train';
import { WorkoutPage } from './pages/Workout';
import { useRouter } from './router';
import { NavBar } from './ui/NavBar';

export function App() {
  const { path } = useRouter();
  if (path === '/sign-in') return <SignInPage />;
  return (
    <>
      <NavBar />
      <main className="page"><Page path={path} /></main>
      <p className="oev-note sample">A mockup with sample data. Changes are gone when you reload.</p>
    </>
  );
}

function Page({ path }: { path: string }) {
  const { navigate } = useRouter();
  const [, place, id] = path.split('/');
  if (path === '/') return <TodayPage />;
  if (path === '/foods') return <FoodsPage />;
  if (place === 'foods' && id) return <FoodPage key={id} foodKey={decodeURIComponent(id)} />;
  if (path === '/train') return <TrainPage />;
  if (path === '/train/coach') return <CoachPage />;
  if (place === 'train' && id) return <WorkoutPage key={id} id={id} />;
  if (path === '/settings') return <SettingsPage />;
  return <EmptyState title="This page does not exist" body="The link may be old." action={{ label: 'Go to Today', onPress: () => navigate('/') }} />;
}
