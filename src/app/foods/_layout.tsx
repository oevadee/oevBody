import { Stack } from 'expo-router';

export default function FoodsLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Foods', headerLargeTitle: true }} />
      <Stack.Screen name="[id]" options={{ title: '' }} />
    </Stack>
  );
}
