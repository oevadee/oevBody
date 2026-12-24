import { Image } from 'expo-image';
import { router } from 'expo-router';
import { minTouch, useTheme } from 'oev-design-system/native';
import { StyleSheet } from 'react-native';

import { TabStack } from '@/components/tab-stack';
import { Tap } from '@/components/tap';

export default function FoodsLayout() {
  return <TabStack title="Foods" action={<AddFood />} />;
}

function AddFood() {
  const { colors } = useTheme();
  return (
    <Tap accessibilityLabel="Add your own food" onPress={() => router.navigate('/food-new')} style={styles.button}>
      <Image source="sf:plus" tintColor={colors.text} style={styles.icon} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  button: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 22, height: 22 },
});
