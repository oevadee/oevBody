import { useTheme } from 'oev-design-system';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { MEAL_LABELS, MEALS, type Meal } from '@/features/diet/meals';

export function MealPicker({ value, onChange }: { value: Meal; onChange: (meal: Meal) => void }) {
  const { colors } = useTheme();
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
            style={[styles.chip, { backgroundColor: selected ? colors.accent : colors.surface }]}>
            <ThemedText type="small" style={{ color: selected ? colors.onAccent : colors.text }}>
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
