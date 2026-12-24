import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Button, EmptyState, minTouch, radius, Screen, spacing, Text, useTheme } from 'oev-design-system/native';
import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { Input } from '@/components/input';
import { Label } from '@/components/label';
import { MealPicker } from '@/components/meal-picker';
import { SignInHint } from '@/components/sign-in-hint';
import { Tap } from '@/components/tap';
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
  try {
    const image = await ImageManipulator.manipulate(asset.uri).resize(size).renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
    if (saved.base64) return saved.base64;
  } catch (e) {
    console.warn('Photo did not open', e);
  }
  throw new Error('This photo did not open. Choose another one.');
}

/** Modal: take or pick a meal photo, let Claude estimate it, then check amounts and log. */
export default function PhotoLogScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ meal?: string; date?: string }>();
  const date = isDayKey(params.date) ? params.date : dayKey();
  const [meal, setMeal] = useState<Meal>(isMeal(params.meal) ? params.meal : defaultMeal());
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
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
    await estimate(result.assets[0]);
  };

  const estimate = async (asset: ImagePicker.ImagePickerAsset) => {
    setPhoto(asset);
    setProblem(null);
    setDrafts(null);
    setAiNote('');
    setBusy(true);
    try {
      const answer = await estimateFromPhoto(await toJpegBase64(asset), note);
      setDrafts(toDrafts(answer));
      setAiNote(answer.note || (answer.items.length ? '' : 'No food found in this photo.'));
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e));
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

  return (
    <Screen scroll style={styles.content}>
      <SignInHint what="Photo logging" />
      <MealPicker value={meal} onChange={setMeal} />

      <Input
        value={note}
        onChangeText={setNote}
        placeholder="Optional note, e.g. fried in butter, 2 eggs"
        accessibilityLabel="Note for the estimate"
      />

      <View style={styles.row}>
        <Button label={photo ? 'Retake' : 'Take photo'} variant={photo ? 'secondary' : 'primary'} onPress={() => pick('camera')} disabled={busy} style={styles.flex} />
        <Button label="Choose photo" onPress={() => pick('library')} disabled={busy} variant="secondary" style={styles.flex} />
      </View>

      {photo ? <Image source={{ uri: photo.uri }} style={styles.photo} contentFit="cover" /> : null}

      {busy ? (
        <View style={styles.row}>
          <ActivityIndicator color={colors.accentText} />
          <Text variant="caption" color="textMuted">
            Looking at your plate…
          </Text>
        </View>
      ) : null}

      {problem && photo ? (
        <EmptyState title="No estimate yet" body={problem} action={{ label: 'Try again', onPress: () => estimate(photo) }} />
      ) : null}

      {aiNote ? (
        <Text variant="caption" color="textMuted">
          {aiNote}
        </Text>
      ) : null}

      {drafts?.map((d, i) => {
        const m = draftMacros(d);
        return (
          <View key={i} style={[styles.item, { borderTopColor: colors.line, opacity: d.include ? 1 : 0.4 }]}>
            <View style={styles.row}>
              <Tap
                accessibilityRole="checkbox"
                accessibilityState={{ checked: d.include }}
                accessibilityLabel={`Include ${d.name}`}
                onPress={() => update(i, { include: !d.include })}
                style={styles.check}>
                <SymbolView
                  name={d.include ? 'checkmark.square.fill' : 'square'}
                  size={24}
                  tintColor={d.include ? colors.accentText : colors.textMuted}
                />
              </Tap>
              <Input value={d.name} onChangeText={(name) => update(i, { name })} accessibilityLabel="Food name" style={styles.flex} />
            </View>
            <View style={styles.row}>
              <Input
                value={d.amount}
                onChangeText={(amount) => update(i, { amount })}
                keyboardType="decimal-pad"
                accessibilityLabel={`Amount of ${d.name}`}
                style={styles.amount}
              />
              <Text variant="caption">{d.unit}</Text>
              <Text variant="caption" color="textMuted" style={styles.flex}>
                {m.kcal} kcal · P {m.proteinG} · C {m.carbsG} · F {m.fatG}
              </Text>
            </View>
          </View>
        );
      })}

      {drafts && drafts.length > 0 ? (
        <>
          <Label>
            Total {total.kcal} kcal · P {total.proteinG} · C {total.carbsG} · F {total.fatG}
          </Label>
          <Text variant="caption" color="textMuted">
            These are estimates. Check the amounts before logging.
          </Text>
          <Button label={`Log ${included.length} ${included.length === 1 ? 'food' : 'foods'}`} onPress={save} disabled={!included.length} />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  amount: { width: 90 },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg },
  item: { gap: spacing.sm, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  check: { minWidth: minTouch, minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
});
