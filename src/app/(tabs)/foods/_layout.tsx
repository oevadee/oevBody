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
          headerLeft: () => (
            <Link href={'/foods/recipes' as never} asChild>
              <Pressable hitSlop={8} accessibilityLabel="Your recipes">
                <ThemedText type="linkPrimary">Recipes</ThemedText>
              </Pressable>
            </Link>
          ),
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
      <Stack.Screen
        name="recipes/index"
        options={{
          title: 'Recipes',
          headerRight: () => (
            <Link href="/recipe-edit" asChild>
              <Pressable hitSlop={8} accessibilityLabel="New recipe">
                <ThemedText type="linkPrimary">New</ThemedText>
              </Pressable>
            </Link>
          ),
        }}
      />
      <Stack.Screen name="recipes/[id]" options={{ title: '' }} />
    </Stack>
  );
}
