import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { AppIcon } from 'oev-design-system/app-icon';
import { EmptyState, palettes, Screen, ThemeProvider, useTheme } from 'oev-design-system/native';
import { useHeaderOptions, useNavigationTheme } from 'oev-design-system/navigation';
import { useEffect } from 'react';

import { FoodsDbProvider } from '@/db/foods/provider';
import { userDb } from '@/db/user/client';
import { themeSync, useThemeSync } from '@/features/appearance/storage';
import { useSync } from '@/features/sync/run';
import migrations from '../../drizzle/migrations';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <ThemeProvider storage={themeSync}>
      <AppIcon />
      <App />
    </ThemeProvider>
  );
}

/** Its own component, as it may only start once the tables are there. */
function Sync() {
  useSync();
  return null;
}

function App() {
  const { scheme } = useTheme();
  const headerOptions = useHeaderOptions();
  const navigationTheme = useNavigationTheme();
  useThemeSync();
  const { success, error } = useMigrations(userDb, migrations);

  useEffect(() => {
    if (error) console.warn('Database migration failed', error);
    if (success || error) SplashScreen.hideAsync();
  }, [success, error]);

  if (error) {
    return (
      <Screen>
        <EmptyState title="Your data did not open" body="Close oevBody and open it again. If that does not help, install the newest version." />
      </Screen>
    );
  }
  if (!success) return null;

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Sync />
      <FoodsDbProvider>
        <Stack screenOptions={headerOptions}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          {/* Modal screens live at src/app/<name>.tsx and are registered here. */}
          <Stack.Screen name="food-new" options={{ presentation: 'modal', title: 'New food' }} />
          <Stack.Screen name="recipe-edit" options={{ presentation: 'modal', title: 'Recipe' }} />
          <Stack.Screen name="targets" options={{ presentation: 'modal', title: 'Daily targets' }} />
          <Stack.Screen name="plan-day-edit" options={{ presentation: 'modal', title: 'Plan' }} />
          <Stack.Screen name="photo-log" options={{ presentation: 'modal', title: 'Log from photo' }} />
          <Stack.Screen name="meal" options={{ presentation: 'modal', headerShown: false }} />
          <Stack.Screen name="onboarding" options={{ presentation: 'fullScreenModal', headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="settings" options={{ presentation: 'modal', title: 'Settings' }} />
          <Stack.Screen name="sign-in" options={{ presentation: 'modal', title: 'Account' }} />
          <Stack.Screen name="coach" options={{ presentation: 'modal', title: 'AI coach' }} />
          {/* Over the camera, which is dark in every theme. */}
          <Stack.Screen
            name="form-check"
            options={{
              presentation: 'fullScreenModal',
              title: 'Form check',
              headerTintColor: palettes.dark.text,
              headerUserInterfaceStyle: 'dark',
            }}
          />
        </Stack>
      </FoodsDbProvider>
    </NavigationThemeProvider>
  );
}
