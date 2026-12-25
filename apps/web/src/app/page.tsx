import type { Metadata } from 'next';

import { TodayScreen } from '../screens/Today';

export const metadata: Metadata = { title: 'Today' };

export default function Page() {
  return <TodayScreen />;
}
