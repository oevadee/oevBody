import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StyleSheet, useColorScheme, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { FoodsDbProvider } from '@/db/foods/provider';
import { userDb } from '@/db/user/client';
import migrations from '../../drizzle/migrations';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const { success, error } = useMigrations(userDb, migrations);

  useEffect(() => {
    if (success || error) SplashScreen.hideAsync();
  }, [success, error]);

  if (error) {
    return (
      <View style={styles.center}>
        <ThemedText type="smallBold">Database migration failed</ThemedText>
        <ThemedText type="small">{error.message}</ThemedText>
      </View>
    );
  }
  if (!success) return null;

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <FoodsDbProvider>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          {/* Modal screens live at src/app/<name>.tsx and are registered here. */}
          <Stack.Screen name="food-new" options={{ presentation: 'modal', title: 'New food' }} />
          <Stack.Screen name="recipe-edit" options={{ presentation: 'modal', title: 'Recipe' }} />
          <Stack.Screen name="targets" options={{ presentation: 'modal', title: 'Daily targets' }} />
          <Stack.Screen name="plan-day-edit" options={{ presentation: 'modal', title: 'Plan' }} />
          <Stack.Screen name="photo-log" options={{ presentation: 'modal', title: 'Log from photo' }} />
          <Stack.Screen name="coach" options={{ presentation: 'modal', title: 'AI coach' }} />
          <Stack.Screen name="form-check" options={{ presentation: 'fullScreenModal', title: 'Form check' }} />
        </Stack>
      </FoodsDbProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
});
