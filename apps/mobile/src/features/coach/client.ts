import { callFunction } from '@/features/account/client';

import { parseCoachReply, type CoachReply, type CoachRequest } from './coach';

/** Calls the `coach` server function, which asks Claude for a new weekly plan. */
export async function askCoach(request: CoachRequest): Promise<CoachReply> {
  const parsed = parseCoachReply(await callFunction('coach', request));
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.value;
}
