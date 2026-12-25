import type { Metadata } from 'next';

import { SettingsScreen } from '../../screens/Settings';

export const metadata: Metadata = { title: 'Settings' };

export default function Page() {
  return <SettingsScreen />;
}
