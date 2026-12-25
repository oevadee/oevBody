import type { Metadata } from 'next';

import { CoachScreen } from '../../../screens/Coach';

export const metadata: Metadata = { title: 'Coach' };

export default function Page() {
  return <CoachScreen />;
}
