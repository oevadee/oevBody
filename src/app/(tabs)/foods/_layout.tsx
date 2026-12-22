import { router, Stack } from 'expo-router';
import { Button } from 'oev-design-system/native';

export default function FoodsLayout() {
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{
          title: 'Foods',
          headerLargeTitle: true,
          headerLeft: () => (
            <Button
              label="Recipes"
              accessibilityLabel="Your recipes"
              variant="quiet"
              onPress={() => router.navigate('/foods/recipes' as never)}
            />
          ),
          headerRight: () => (
            <Button label="New food" accessibilityLabel="Add your own food" variant="quiet" onPress={() => router.navigate('/food-new')} />
          ),
        }}
      />
      <Stack.Screen name="[key]" options={{ title: '' }} />
      <Stack.Screen
        name="recipes/index"
        options={{
          title: 'Recipes',
          headerRight: () => (
            <Button label="New" accessibilityLabel="New recipe" variant="quiet" onPress={() => router.navigate('/recipe-edit')} />
          ),
        }}
      />
      <Stack.Screen name="recipes/[id]" options={{ title: '' }} />
    </Stack>
  );
}
