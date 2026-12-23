import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { AppIcon } from 'oev-design-system/app-icon';
import { Screen, spacing, Text, ThemeProvider, useTheme } from 'oev-design-system/native';
import { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';

import { Label } from '@/components/label';
import { FoodsDbProvider } from '@/db/foods/provider';
import { userDb } from '@/db/user/client';
import { themeSync, useThemeSync } from '@/features/appearance/storage';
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

function App() {
  const { scheme, colors } = useTheme();
  useThemeSync();
  const navTheme = useMemo<Theme>(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.accentText,
        background: colors.background,
        card: colors.background,
        text: colors.text,
        border: colors.line,
        notification: colors.danger,
      },
    };
  }, [scheme, colors]);
  const { success, error } = useMigrations(userDb, migrations);

  useEffect(() => {
    if (success || error) SplashScreen.hideAsync();
  }, [success, error]);

  if (error) {
    return (
      <Screen style={styles.center}>
        <Label>Database migration failed</Label>
        <Text variant="caption">{error.message}</Text>
      </Screen>
    );
  }
  if (!success) return null;

  return (
    <NavigationThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <FoodsDbProvider>
        <Stack>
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
          <Stack.Screen name="form-check" options={{ presentation: 'fullScreenModal', title: 'Form check' }} />
        </Stack>
      </FoodsDbProvider>
    </NavigationThemeProvider>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
});
