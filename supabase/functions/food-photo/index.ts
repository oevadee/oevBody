// Supabase Edge Function (Deno): estimates the foods, grams and macros in a meal photo with Claude.
// Uses the same secrets as `coach`: ANTHROPIC_API_KEY, COACH_TOKEN.
// Deploy: supabase functions deploy food-photo
import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';

const MODEL = 'claude-haiku-5-5';
/** ~1.5 MB of base64. The app sends a 1024 px JPEG, usually 100–250 KB. */
const MAX_IMAGE_CHARS = 2_000_000;

const SYSTEM = `You estimate what is on a plate from one photo, for a calorie tracker used in Poland.

Rules:
- List each separate food you can see as its own item (e.g. "Chicken breast, grilled", "White rice, cooked", "Cucumber salad with cream"). Combine tiny garnishes into the dish they belong to.
- name: short, plain English, say how it is cooked when it matters for calories.
- grams: your best estimate of the edible amount on the plate, judged from plate, cutlery and hand size. Round to 5 g. For drinks, give ml and set unit to "ml".
- Macros are per 100 g (or 100 ml) of that food as served, from typical nutrition tables, including cooking fat you can see or that is usual for the dish.
- If the person adds a note (e.g. "cooked in butter", "two eggs"), trust it over the photo.
- If there is no food in the photo, return no items and say so in note.
- note: one short sentence for the person about what was hard to judge (hidden oil, sauce, portion depth), or an empty string. No markdown.`;

const schema = {
  type: 'object',
  properties: {
    note: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          grams: { type: 'number' },
          unit: { type: 'string', enum: ['g', 'ml'] },
          kcalPer100: { type: 'number' },
          proteinPer100: { type: 'number' },
          carbsPer100: { type: 'number' },
          fatPer100: { type: 'number' },
        },
        required: ['name', 'grams', 'unit', 'kcalPer100', 'proteinPer100', 'carbsPer100', 'fatPer100'],
        additionalProperties: false,
      },
    },
  },
  required: ['note', 'items'],
  additionalProperties: false,
} as const;

const client = new Anthropic(); // reads ANTHROPIC_API_KEY

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only.' }, 405);
  const token = Deno.env.get('COACH_TOKEN');
  if (!token || req.headers.get('x-coach-token') !== token) return json({ error: 'Not allowed.' }, 401);

  let input: { imageBase64?: unknown; note?: unknown };
  try {
    input = await req.json();
  } catch {
    return json({ error: 'Body must be JSON.' }, 400);
  }
  const image = typeof input.imageBase64 === 'string' ? input.imageBase64 : '';
  if (!image) return json({ error: 'imageBase64 is required.' }, 400);
  if (image.length > MAX_IMAGE_CHARS) return json({ error: 'Photo is too large.' }, 413);
  const note = String(input.note ?? '').slice(0, 300).trim();

  try {
    const response = await client.messages.parse({
      model: MODEL,
      max_tokens: 2000,
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } },
            { type: 'text', text: note ? `Note from the person: ${note}` : 'Estimate this meal.' },
          ],
        },
      ],
      output_config: { format: jsonSchemaOutputFormat(schema) },
    });
    if (response.stop_reason === 'refusal') return json({ error: 'Claude declined this photo.' }, 422);
    if (!response.parsed_output) return json({ error: 'The estimate was cut off. Try again.' }, 502);
    console.log('food-photo usage', response.usage.input_tokens, response.usage.output_tokens);
    return json(response.parsed_output);
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return json({ error: 'Anthropic API key is missing or wrong.' }, 500);
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'Claude is busy. Try again in a minute.' }, 429);
    if (e instanceof Anthropic.APIError) return json({ error: `Claude API error ${e.status}.` }, 502);
    return json({ error: 'Failed to reach Claude.' }, 502);
  }
});
