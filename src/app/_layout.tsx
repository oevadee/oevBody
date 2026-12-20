import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { FoodsDbProvider } from '@/db/foods/provider';
import { userDb } from '@/db/user/client';
import { AppearanceProvider, useAppearance } from '@/features/appearance/provider';
import migrations from '../../drizzle/migrations';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <AppearanceProvider>
      <App />
    </AppearanceProvider>
  );
}

function App() {
  const { mode, palette } = useAppearance();
  const navTheme = useMemo<Theme>(() => {
    const base = mode === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: palette.accentText,
        background: palette.background,
        card: palette.background,
        text: palette.text,
        border: palette.line,
        notification: palette.danger,
      },
    };
  }, [mode, palette]);
  const { success, error } = useMigrations(userDb, migrations);

  useEffect(() => {
    if (success || error) SplashScreen.hideAsync();
  }, [success, error]);

  if (error) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText type="smallBold">Database migration failed</ThemedText>
        <ThemedText type="small">{error.message}</ThemedText>
      </ThemedView>
    );
  }
  if (!success) return null;

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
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
