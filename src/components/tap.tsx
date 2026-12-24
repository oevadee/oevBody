import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

/** A card or row that can be tapped. It fades while pressed, like the design system's buttons. */
export function Tap({ style, ...props }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  return <Pressable accessibilityRole="button" {...props} style={({ pressed }) => [style, pressed && { opacity: 0.7 }]} />;
}
