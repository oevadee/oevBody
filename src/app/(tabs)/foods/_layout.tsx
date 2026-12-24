import { router, Stack } from 'expo-router';
import { Button } from 'oev-design-system/native';

export default function FoodsLayout() {
  return (
    <Stack screenOptions={{ headerShadowVisible: false }}>
      {/* Draws its own title, as Today does. This one is for the back button. */}
      <Stack.Screen name="index" options={{ title: 'Foods', headerShown: false }} />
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
