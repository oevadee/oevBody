import type { Metadata } from 'next';

import { RecipeScreen } from '../../../screens/Recipe';

export const metadata: Metadata = { title: 'Edit recipe' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RecipeScreen id={id} />;
}
