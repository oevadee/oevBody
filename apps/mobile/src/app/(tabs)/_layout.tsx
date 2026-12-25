import { AppTabs } from 'oev-design-system/navigation';

import { useFirstStart } from '@/features/onboarding/first-start';

export default function TabsLayout() {
  useFirstStart();
  return (
    <AppTabs
      tabs={[
        { name: '(today)', label: 'Today', icon: 'sun.max', selectedIcon: 'sun.max.fill' },
        { name: 'foods', label: 'Foods', icon: 'fork.knife' },
        { name: 'train', label: 'Train', icon: 'dumbbell', selectedIcon: 'dumbbell.fill' },
      ]}
    />
  );
}
