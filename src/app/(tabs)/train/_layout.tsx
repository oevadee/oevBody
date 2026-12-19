import { Stack } from 'expo-router';

export default function TrainLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Training', headerLargeTitle: true }} />
      <Stack.Screen name="[id]" options={{ title: '' }} />
    </Stack>
  );
}
