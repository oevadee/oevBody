import { Alert } from 'react-native';

/** For saving on the phone that went wrong. The technical error only goes to the log. */
export function alertFailed(title: string, error: unknown): void {
  console.warn(title, error);
  Alert.alert(title, 'Something went wrong on this phone. Try again.');
}
