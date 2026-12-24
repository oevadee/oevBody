import { Stack } from 'expo-router';
import { useHeaderOptions } from 'oev-design-system/navigation';

export default function TrainLayout() {
  return (
    <Stack screenOptions={useHeaderOptions()}>
      {/* Draws its own title, as Today does. The coach intro shows the header. */}
      <Stack.Screen name="index" options={{ title: 'Training', headerShown: false }} />
      <Stack.Screen name="[id]" options={{ title: '' }} />
    </Stack>
  );
}
