import { parsePhotoEstimate, type PhotoEstimate } from '@oevbody/core/photo/estimate';

import { callFunction } from '@/features/account/client';


/** Sends a JPEG (base64) to the `food-photo` server function, which asks Claude what's on the plate. */
export async function estimateFromPhoto(imageBase64: string, note: string): Promise<PhotoEstimate> {
  const parsed = parsePhotoEstimate(await callFunction('food-photo', { imageBase64, note }));
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.value;
}
