import { TextField, type TextFieldProps } from 'oev-design-system/native';

/** The design system's text field for ordinary words: capitals and autocorrect as iOS does them. */
export function Input(props: TextFieldProps) {
  return <TextField autoCapitalize="sentences" autoCorrect spellCheck {...props} />;
}
