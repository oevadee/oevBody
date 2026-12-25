import type { Metadata } from 'next';

import { FoodsScreen } from '../../screens/Foods';

export const metadata: Metadata = { title: 'Foods' };

export default function Page() {
  return <FoodsScreen />;
}
