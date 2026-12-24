import { AppTabs as SharedTabs } from 'oev-design-system/navigation';

export default function AppTabs() {
  return (
    <SharedTabs
      tabs={[
        { name: 'index', label: 'Today', icon: 'chart.pie', selectedIcon: 'chart.pie.fill' },
        { name: 'foods', label: 'Foods', icon: 'magnifyingglass' },
        { name: 'train', label: 'Train', icon: 'dumbbell', selectedIcon: 'dumbbell.fill' },
      ]}
    />
  );
}
