import type { Metadata } from 'next';

import { RecipeScreen } from '../../screens/Recipe';

export const metadata: Metadata = { title: 'New recipe' };

export default function Page() {
  return <RecipeScreen />;
}
