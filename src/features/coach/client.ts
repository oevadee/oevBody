import { parseCoachReply, type CoachReply, type CoachRequest } from './coach';

/** Set in .env.local (see README → AI coach). EXPO_PUBLIC_ values are inlined at build time. */
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const COACH_TOKEN = process.env.EXPO_PUBLIC_COACH_TOKEN;

export function coachConfigured(): boolean {
  return Boolean(SUPABASE_URL && COACH_TOKEN);
}

/** Calls the `coach` Edge Function, which asks Claude for a new weekly plan. */
export async function askCoach(request: CoachRequest): Promise<CoachReply> {
  if (!SUPABASE_URL || !COACH_TOKEN) {
    throw new Error('The coach isn’t set up yet: add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_COACH_TOKEN to .env.local and rebuild.');
  }
  const res = await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/coach`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-coach-token': COACH_TOKEN },
    body: JSON.stringify(request),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? `Coach failed (HTTP ${res.status}).`);
  const parsed = parseCoachReply(body);
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.value;
}
