import type { Metadata } from 'next';

import { WorkoutScreen } from '../../../screens/Workout';

export const metadata: Metadata = { title: 'Workout' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WorkoutScreen id={id} />;
}
