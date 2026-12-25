import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useRef, useState } from 'react';
import { Alert } from 'react-native';

import { addPicture, removePicture, useAccount } from './client';
import { refreshProfile } from './profile';

/** Square, and small: a picture is never shown larger than this. The same in every oev app. */
const SIZE = 512;
const QUALITY = 0.8;

type Source = 'camera' | 'library';

/** Null when the person cancels or did not allow the camera. */
async function pick(from: Source): Promise<ImagePicker.ImagePickerAsset | null> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 };
  if (from === 'camera') {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) {
      Alert.alert('No access to the camera', 'Allow oevBody to use the camera in the Settings app.');
      return null;
    }
  }
  const result = from === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  return result.assets?.[0] ?? null;
}

/** A JPEG of SIZE by SIZE, cut to the middle if the picker gave something not quite square. */
async function square({ uri, width, height }: ImagePicker.ImagePickerAsset): Promise<ArrayBuffer> {
  const context = ImageManipulator.manipulate(uri);
  const side = Math.min(width, height);
  if (side > 0 && width !== height) {
    context.crop({ originX: Math.floor((width - side) / 2), originY: Math.floor((height - side) / 2), width: side, height: side });
  }
  const image = await context.resize({ width: SIZE, height: SIZE }).renderAsync();
  const { base64 } = await image.saveAsync({ format: SaveFormat.JPEG, compress: QUALITY, base64: true });
  if (!base64) throw new Error('The picture could not be made');
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)).buffer;
}

/** Changing the picture that every oev app shows, in the shape that `Profile` takes. */
export function usePicture() {
  const account = useAccount();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // State updates too late to stop a second tap in the same frame.
  const running = useRef(false);

  const run = async (work: () => Promise<unknown>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setProblem(null);
    try {
      await work();
      await refreshProfile();
    } catch (error) {
      console.warn('The profile picture did not change', error);
      setProblem('Your picture was not changed. Check your connection and try again.');
    }
    running.current = false;
    setBusy(false);
  };

  return {
    busy,
    problem,
    onPick: (from: Source) =>
      void run(async () => {
        const picked = account.status === 'in' ? await pick(from) : null;
        if (picked && account.status === 'in') await addPicture(account.id, await square(picked));
      }),
    onRemove: () => void run(removePicture),
  };
}
