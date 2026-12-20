import { View, type ViewProps } from 'react-native';

import { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedViewProps = ViewProps & {
  /** Background role. 'surface' draws a card: surface fill with a thin line border. */
  type?: ThemeColor;
};

export function ThemedView({ style, type, ...otherProps }: ThemedViewProps) {
  const theme = useTheme();
  const role = type ?? 'background';
  const border = role === 'surface' ? { borderColor: theme.line, borderWidth: 1 } : null;

  return <View style={[{ backgroundColor: theme[role] }, border, style]} {...otherProps} />;
}
