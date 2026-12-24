import { Text, type TextProps } from 'oev-design-system/native';
import { StyleSheet } from 'react-native';

/** A small bold line: the name of a field, or a value next to its caption. */
export function Label({ style, ...props }: TextProps) {
  return <Text variant="caption" {...props} style={[styles.label, style]} />;
}

const styles = StyleSheet.create({ label: { fontWeight: '600' } });
