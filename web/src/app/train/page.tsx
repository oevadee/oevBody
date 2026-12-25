import type { Metadata } from 'next';

import { TrainScreen } from '../../screens/Train';

export const metadata: Metadata = { title: 'Train' };

export default function Page() {
  return <TrainScreen />;
}
