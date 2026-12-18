import { eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MacroRow } from '@/components/macro-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { userDb } from '@/db/user/client';
import { mealLog } from '@/db/user/schema';
import { sumMacros } from '@/features/food/macros';
import { dayKey } from '@/lib/date';

export default function TodayScreen() {
  const today = dayKey();
  const { data: entries } = useLiveQuery(userDb.select().from(mealLog).where(eq(mealLog.date, today)), [today]);
  const totals = sumMacros(entries ?? []);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="subtitle">Today</ThemedText>
          <ThemedView type="backgroundElement" style={styles.card}>
            <MacroRow macros={totals} />
          </ThemedView>
          <ThemedText type="small" themeColor="textSecondary">
            {entries?.length
              ? `${entries.length} entries logged`
              : 'Nothing logged yet. Meal logging arrives in Phase 1; search foods in the Foods tab.'}
          </ThemedText>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: BottomTabInset + Spacing.three },
  card: { borderRadius: 16, padding: Spacing.three },
});
