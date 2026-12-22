import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useTheme } from 'oev-design-system';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { MealPicker } from '@/components/meal-picker';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { defaultMeal, isMeal, type Meal } from '@/features/diet/meals';
import { logEstimatedFoods } from '@/features/diet/repo';
import { sumMacros } from '@/features/food/macros';
import { estimateFromPhoto } from '@/features/photo/client';
import { draftMacros, draftsToLog, toDrafts, type PhotoItemDraft } from '@/features/photo/estimate';
import { dayKey, isDayKey } from '@/lib/date';

/** Longest side sent to Claude. Smaller photo = fewer tokens; 1024 px is plenty to tell foods apart. */
const MAX_SIDE = 1024;

async function toJpegBase64(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const size = asset.width >= asset.height ? { width: Math.min(asset.width, MAX_SIDE) } : { height: Math.min(asset.height, MAX_SIDE) };
  const image = await ImageManipulator.manipulate(asset.uri).resize(size).renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  if (!saved.base64) throw new Error('Could not read the photo.');
  return saved.base64;
}

/** Modal: take or pick a meal photo, let Claude estimate it, then check amounts and log. */
export default function PhotoLogScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ meal?: string; date?: string }>();
  const date = isDayKey(params.date) ? params.date : dayKey();
  const [meal, setMeal] = useState<Meal>(isMeal(params.meal) ? params.meal : defaultMeal());
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [aiNote, setAiNote] = useState('');
  const [drafts, setDrafts] = useState<PhotoItemDraft[] | null>(null);

  const pick = async (source: 'camera' | 'library') => {
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Camera access needed', 'Allow camera access for oevBody in Settings, or choose a photo instead.');
        return;
      }
    }
    const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setPhotoUri(asset.uri);
    setDrafts(null);
    setAiNote('');
    setBusy(true);
    try {
      const estimate = await estimateFromPhoto(await toJpegBase64(asset), note);
      setDrafts(toDrafts(estimate));
      setAiNote(estimate.note || (estimate.items.length ? '' : 'No food found in this photo.'));
    } catch (e) {
      Alert.alert('Photo estimate failed', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const update = (i: number, patch: Partial<PhotoItemDraft>) =>
    setDrafts((ds) => ds && ds.map((d, j) => (j === i ? { ...d, ...patch } : d)));

  const save = async () => {
    if (!drafts) return;
    const result = draftsToLog(drafts);
    if (!result.ok) {
      Alert.alert('Can’t log yet', result.error);
      return;
    }
    await logEstimatedFoods(result.value, meal, date);
    router.back();
  };

  const included = drafts?.filter((d) => d.include) ?? [];
  const total = sumMacros(included.map(draftMacros));
  const input = [styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1 }];

  return (
    <ThemedView style={styles.container}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <MealPicker value={meal} onChange={setMeal} />

        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Optional note, e.g. fried in butter, 2 eggs"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Note for the estimate"
          style={input}
        />

        <View style={styles.row}>
          <Button label={photoUri ? 'Retake' : 'Take photo'} onPress={() => pick('camera')} disabled={busy} primary />
          <Button label="Choose photo" onPress={() => pick('library')} disabled={busy} />
        </View>

        {photoUri ? <Image source={{ uri: photoUri }} style={styles.photo} contentFit="cover" /> : null}

        {busy ? (
          <View style={styles.row}>
            <ActivityIndicator />
            <ThemedText type="small" themeColor="textMuted">
              Looking at your plate…
            </ThemedText>
          </View>
        ) : null}

        {aiNote ? (
          <ThemedText type="small" themeColor="textMuted">
            {aiNote}
          </ThemedText>
        ) : null}

        {drafts?.map((d, i) => {
          const m = draftMacros(d);
          return (
            <View key={i} style={[styles.item, { borderTopColor: colors.surface, opacity: d.include ? 1 : 0.4 }]}>
              <View style={styles.row}>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: d.include }}
                  accessibilityLabel={`Include ${d.name}`}
                  hitSlop={8}
                  onPress={() => update(i, { include: !d.include })}>
                  <ThemedText type="subtitle">{d.include ? '☑' : '☐'}</ThemedText>
                </Pressable>
                <TextInput value={d.name} onChangeText={(name) => update(i, { name })} accessibilityLabel="Food name" style={[input, styles.flex]} />
              </View>
              <View style={styles.row}>
                <TextInput
                  value={d.amount}
                  onChangeText={(amount) => update(i, { amount })}
                  keyboardType="decimal-pad"
                  accessibilityLabel={`Amount of ${d.name}`}
                  style={[input, styles.amount]}
                />
                <ThemedText type="small">{d.unit}</ThemedText>
                <ThemedText type="small" themeColor="textMuted" style={styles.flex}>
                  {m.kcal} kcal · P {m.proteinG} · C {m.carbsG} · F {m.fatG}
                </ThemedText>
              </View>
            </View>
          );
        })}

        {drafts && drafts.length > 0 ? (
          <>
            <ThemedText type="smallBold">
              Total {total.kcal} kcal · P {total.proteinG} · C {total.carbsG} · F {total.fatG}
            </ThemedText>
            <ThemedText type="small" themeColor="textMuted">
              These are estimates. Check the amounts before logging.
            </ThemedText>
            <Button label={`Log ${included.length} ${included.length === 1 ? 'food' : 'foods'}`} onPress={save} disabled={!included.length} primary />
          </>
        ) : null}
      </ScrollView>
    </ThemedView>
  );
}

function Button({ label, onPress, disabled, primary }: { label: string; onPress: () => void; disabled?: boolean; primary?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={[styles.button, { backgroundColor: primary ? colors.accent : colors.surface, opacity: disabled ? 0.5 : 1 }]}>
      <ThemedText type="smallBold" style={{ color: primary ? colors.onAccent : colors.text }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
  input: { borderRadius: 12, paddingHorizontal: Spacing.three, paddingVertical: 10, fontSize: 17 },
  amount: { width: 90 },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 14 },
  item: { gap: Spacing.two, paddingTop: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth },
  button: { flex: 1, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
});
