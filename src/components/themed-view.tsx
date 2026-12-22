import { useTheme, type Colors } from 'oev-design-system';
import { View, type ViewProps } from 'react-native';

export type ThemedViewProps = ViewProps & {
  /** Background role. 'surface' draws a card: surface fill with a thin line border. */
  type?: keyof Colors;
};

export function ThemedView({ style, type, ...otherProps }: ThemedViewProps) {
  const { colors } = useTheme();
  const role = type ?? 'background';
  const border = role === 'surface' ? { borderColor: colors.line, borderWidth: 1 } : null;

  return <View style={[{ backgroundColor: colors[role] }, border, style]} {...otherProps} />;
}
