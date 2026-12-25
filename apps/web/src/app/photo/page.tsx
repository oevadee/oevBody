import type { Metadata } from 'next';

import { PhotoScreen } from '../../screens/Photo';

export const metadata: Metadata = { title: 'Log from a photo' };

export default function Page() {
  return <PhotoScreen />;
}
