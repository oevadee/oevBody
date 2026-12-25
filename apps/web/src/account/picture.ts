import type { ProfilePhoto } from 'oev-design-system/web';
import { useState } from 'react';

import { addPicture, removePicture } from './client';
import { usePerson } from './person';

/** Square, and small: a picture is never shown larger than this. The same in every oev app. */
const SIZE = 512;
const QUALITY = 0.8;

/** The middle of the photo, as a JPEG of SIZE by SIZE. */
async function square(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const context = canvas.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    // JPEG has no transparency: a transparent PNG would otherwise turn black.
    context.fillStyle = 'white';
    context.fillRect(0, 0, SIZE, SIZE);
    context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
    return await new Promise((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/jpeg', QUALITY),
    );
  } finally {
    bitmap.close();
  }
}

/** Changing the picture that every oev app shows, in the shape that `Profile` takes. */
export function usePicture(): ProfilePhoto {
  const { person, refresh } = usePerson();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const run = async (work: () => Promise<string | null>) => {
    setBusy(true);
    setProblem(null);
    setProblem(await work().catch(() => 'Your picture was not changed. Check your connection and try again.'));
    setBusy(false);
  };
  return {
    busy,
    problem,
    onPick: (file) =>
      void run(async () => {
        const picture = await square(file).catch(() => null);
        if (!picture) return 'This photo did not open. Choose another one.';
        await addPicture(person!.id, picture);
        await refresh();
        return null;
      }),
    onRemove: () =>
      void run(async () => {
        await removePicture();
        await refresh();
        return null;
      }),
  };
}
