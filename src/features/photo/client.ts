import { parsePhotoEstimate, type PhotoEstimate } from './estimate';

/** Same Supabase project and token as the AI coach (see README → AI coach). */
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const COACH_TOKEN = process.env.EXPO_PUBLIC_COACH_TOKEN;

/** Sends a JPEG (base64) to the `food-photo` Edge Function, which asks Claude what's on the plate. */
export async function estimateFromPhoto(imageBase64: string, note: string): Promise<PhotoEstimate> {
  if (!SUPABASE_URL || !COACH_TOKEN) {
    throw new Error('Photo logging isn’t set up yet: add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_COACH_TOKEN to .env.local and rebuild.');
  }
  const res = await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/food-photo`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-coach-token': COACH_TOKEN },
    body: JSON.stringify({ imageBase64, note }),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? `Photo estimate failed (HTTP ${res.status}).`);
  const parsed = parsePhotoEstimate(body);
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.value;
}
