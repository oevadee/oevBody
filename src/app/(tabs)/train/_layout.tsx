import { Stack } from 'expo-router';

export default function TrainLayout() {
  return (
    <Stack screenOptions={{ headerShadowVisible: false }}>
      {/* Draws its own title, as Today does. The coach intro shows the header. */}
      <Stack.Screen name="index" options={{ title: 'Training', headerShown: false }} />
      <Stack.Screen name="[id]" options={{ title: '' }} />
    </Stack>
  );
}
