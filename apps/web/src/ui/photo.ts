/** Longest side that is sent, as on the iPhone. Enough to tell foods apart. */
const MAX_SIDE = 1024;

/** A photo of any size as a small JPEG, in base64. */
export async function toJpegBase64(file: File): Promise<string> {
  let picture: ImageBitmap;
  try {
    picture = await createImageBitmap(file); // Turned the right way up.
  } catch {
    throw new Error('This photo cannot be opened here. Choose a JPEG or PNG.');
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return canvas.toDataURL('image/jpeg', 0.7).split(',')[1]!;
}
