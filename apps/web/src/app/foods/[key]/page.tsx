import type { Metadata } from 'next';

import { FoodScreen } from '../../../screens/Food';

export const metadata: Metadata = { title: 'Food' };

export default async function Page({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return <FoodScreen foodKey={decodeURIComponent(key)} />;
}
