// Supabase Edge Function (Deno): writes Adi's weekly training plan with Claude.
// Secrets (supabase secrets set …): ANTHROPIC_API_KEY, COACH_TOKEN.
// Deploy: supabase functions deploy coach
import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';

const MODEL = 'claude-haiku-5-5';

const SYSTEM = `You are a strength and conditioning coach writing a one-week training plan for one person.
The plan repeats weekly, so write the week the person should do next.

Rules:
- Use exactly the number of training days asked for. Spread them so muscle groups get rest (e.g. no heavy legs two days in a row).
- Weekdays are numbers: 1 = Monday … 7 = Sunday. Leave rest days out.
- 4 to 7 exercises per day. Use common exercise names in English (e.g. "Bench press", "Romanian deadlift"). Keep an exercise's name the same as in the current plan when you keep that exercise, so history lines up.
- Sets 1–10, reps 1–30. weightKg is the working weight in kg, or null for bodyweight exercises.
- Base weights on the logged history: if the person hit all planned reps last time, add a small step (2.5 kg upper body, 5 kg lower body); if they missed reps, keep the weight; if they missed badly twice, drop about 10%. For exercises with no history, pick a conservative weight or null.
- Respect injuries, equipment and time limits. Fit volume to age, experience, daily activity and diet (e.g. less volume when eating in a deficit).
- If the person asks for a change, make it, and keep the rest of the plan stable.
- summary: 2 to 4 short sentences for the person, in plain English, saying what changed versus the current plan and why. No markdown.`;

const schema = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    days: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          weekday: { type: 'integer', enum: [1, 2, 3, 4, 5, 6, 7] },
          title: { type: 'string' },
          exercises: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                sets: { type: 'integer' },
                reps: { type: 'integer' },
                weightKg: { type: ['number', 'null'] },
              },
              required: ['name', 'sets', 'reps', 'weightKg'],
              additionalProperties: false,
            },
          },
        },
        required: ['weekday', 'title', 'exercises'],
        additionalProperties: false,
      },
    },
  },
  required: ['summary', 'days'],
  additionalProperties: false,
} as const;

interface CoachRequest {
  goal: string;
  age: number;
  heightCm: number;
  weightKg: number;
  lifestyle: string;
  diet: string;
  daysPerWeek: number;
  notes: string;
  request: string;
  today: string;
  currentPlan: string;
  history: string;
}

const client = new Anthropic(); // reads ANTHROPIC_API_KEY

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function clip(value: unknown, max: number): string {
  return String(value ?? '').slice(0, max);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only.' }, 405);
  const token = Deno.env.get('COACH_TOKEN');
  if (!token || req.headers.get('x-coach-token') !== token) return json({ error: 'Not allowed.' }, 401);

  let input: CoachRequest;
  try {
    input = await req.json();
  } catch {
    return json({ error: 'Body must be JSON.' }, 400);
  }
  const days = Number(input.daysPerWeek);
  if (!Number.isInteger(days) || days < 1 || days > 7) return json({ error: 'daysPerWeek must be 1 to 7.' }, 400);

  const prompt = [
    `Today: ${clip(input.today, 10)}`,
    `Goal: ${clip(input.goal, 500)}`,
    `Age: ${clip(input.age, 3)}, height: ${clip(input.heightCm, 5)} cm, weight: ${clip(input.weightKg, 6)} kg`,
    `Daily life and other sport: ${clip(input.lifestyle, 500)}`,
    `Current diet: ${clip(input.diet, 500)}`,
    `Training days per week: ${days}`,
    `Experience, injuries, equipment, time: ${clip(input.notes, 1000) || 'none'}`,
    '',
    `What the person wants changed now: ${clip(input.request, 1000) || 'nothing specific, write next week with sensible progression'}`,
    '',
    'Current weekly plan:',
    clip(input.currentPlan, 4000),
    '',
    'Workouts logged in the last 4 weeks (reps×kg, or reps alone for bodyweight):',
    clip(input.history, 12000),
  ].join('\n');

  try {
    const response = await client.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      system: SYSTEM,
      messages: [{ role: 'user', content: prompt }],
      output_config: { format: jsonSchemaOutputFormat(schema) },
    });
    if (response.stop_reason === 'refusal') return json({ error: 'The coach declined this request.' }, 422);
    if (!response.parsed_output) return json({ error: 'The coach reply was cut off. Try again.' }, 502);
    console.log('coach usage', response.usage.input_tokens, response.usage.output_tokens);
    return json(response.parsed_output);
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return json({ error: 'Anthropic API key is missing or wrong.' }, 500);
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'Coach is busy. Try again in a minute.' }, 429);
    if (e instanceof Anthropic.APIError) return json({ error: `Claude API error ${e.status}.` }, 502);
    return json({ error: 'Coach failed to reach Claude.' }, 502);
  }
});
