import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { MEAL_LABELS, MEALS, type Meal } from '@/features/diet/meals';
import { useTheme } from '@/hooks/use-theme';

export function MealPicker({ value, onChange }: { value: Meal; onChange: (meal: Meal) => void }) {
  const theme = useTheme();
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {MEALS.map((meal) => {
        const selected = meal === value;
        return (
          <Pressable
            key={meal}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(meal)}
            style={[styles.chip, { backgroundColor: selected ? theme.text : theme.backgroundElement }]}>
            <ThemedText type="small" style={{ color: selected ? theme.background : theme.text }}>
              {MEAL_LABELS[meal]}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { borderRadius: 999, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
});
