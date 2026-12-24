import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { router, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { AppIcon } from 'oev-design-system/app-icon';
import { Button, EmptyState, palettes, Screen, ThemeProvider, useTheme } from 'oev-design-system/native';
import { useHeaderOptions, useNavigationTheme } from 'oev-design-system/navigation';
import { useEffect } from 'react';

import { FoodsDbProvider } from '@/db/foods/provider';
import { userDb } from '@/db/user/client';
import { useProfileRefresh } from '@/features/account/profile';
import { themeSync, useThemeSync } from '@/features/appearance/storage';
import { useSync } from '@/features/sync/run';
import migrations from '../../drizzle/migrations';

SplashScreen.preventAutoHideAsync();

/** Keeps the tabs below whatever a link opens, so there is always a way back. */
export const unstable_settings = { initialRouteName: '(tabs)' };

/** A form or a question over the app. A form with changes asks before Cancel closes it. */
const modal = (title: string) =>
  ({
    presentation: 'modal',
    title,
    headerLeft: () => <Button label="Cancel" variant="quiet" onPress={() => router.back()} />,
  }) as const;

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
  useProfileRefresh();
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
          {/* The title is what VoiceOver says for the back button. */}
          <Stack.Screen name="(tabs)" options={{ title: 'Back', headerShown: false }} />
          <Stack.Screen name="profile" options={{ title: 'Profile' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="foods/[key]" options={{ title: '' }} />
          <Stack.Screen name="foods/recipes/index" options={{ title: 'Recipes' }} />
          <Stack.Screen name="foods/recipes/[id]" options={{ title: '' }} />
          <Stack.Screen name="train/[id]" options={{ title: '' }} />
          <Stack.Screen name="food-new" options={modal('New food')} />
          <Stack.Screen name="recipe-edit" options={modal('Recipe')} />
          <Stack.Screen name="targets" options={modal('Daily targets')} />
          <Stack.Screen name="plan-day-edit" options={modal('Plan')} />
          <Stack.Screen name="photo-log" options={modal('Log from photo')} />
          <Stack.Screen name="coach" options={modal('AI coach')} />
          {/* These draw their own header. */}
          <Stack.Screen name="meal" options={{ presentation: 'modal', headerShown: false }} />
          <Stack.Screen name="sign-in" options={{ presentation: 'fullScreenModal', headerShown: false }} />
          <Stack.Screen name="welcome" options={{ presentation: 'fullScreenModal', headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="onboarding" options={{ presentation: 'fullScreenModal', headerShown: false, gestureEnabled: false }} />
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
