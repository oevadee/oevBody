import { Link, Stack } from 'expo-router';
import { Pressable } from 'react-native';

import { ThemedText } from '@/components/themed-text';

export default function FoodsLayout() {
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{
          title: 'Foods',
          headerLargeTitle: true,
          headerRight: () => (
            <Link href="/food-new" asChild>
              <Pressable hitSlop={8} accessibilityLabel="Add your own food">
                <ThemedText type="linkPrimary">New food</ThemedText>
              </Pressable>
            </Link>
          ),
        }}
      />
      <Stack.Screen name="[key]" options={{ title: '' }} />
    </Stack>
  );
}
