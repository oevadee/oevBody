import { NativeTabs } from 'expo-router/native-tabs';
import { useTheme } from 'oev-design-system/native';


export default function AppTabs() {
  const { colors } = useTheme();

  return (
    <NativeTabs
      backgroundColor={colors.surface}
      tintColor={colors.accentText}
      iconColor={{ default: colors.textMuted, selected: colors.accentText }}
      labelStyle={{ default: { color: colors.textMuted }, selected: { color: colors.accentText } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="chart.pie.fill" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="foods">
        <NativeTabs.Trigger.Label>Foods</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="magnifyingglass" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="train">
        <NativeTabs.Trigger.Label>Train</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="dumbbell.fill" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
