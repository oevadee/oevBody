'use client';

import { EmptyState } from 'oev-design-system/web';

import { useRouter } from '../ui/router';

export default function NotFound() {
  const { navigate } = useRouter();
  return <EmptyState title="This page does not exist" body="The link may be old." action={{ label: 'Go to Today', onPress: () => navigate('/') }} />;
}
