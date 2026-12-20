# oevBody

Personal iPhone app for tracking diet and training. Expo SDK 58 (React Native 0.88), iOS 18+, iPhone only.
The full spec lives in the project's "oevBody app spec" doc.

## Status: Phase 0 (foundation)

- Expo Router app with two tabs: **Today** (daily kcal and macros from the meal log) and **Foods** (search the food catalogue, open a food, set an amount, see its macros).
- `foods.db`: a read-only food catalogue bundled with the app, searched with SQLite FTS5. Polish letters are folded, so `maslo` finds `Masło`.
- `user.db`: Adi's own data (meal log, recipes, targets, training), managed by Drizzle ORM migrations.
- `tools/food-import`: builds `foods.db` from the Open Food Facts export, filtered to products sold in Poland.

Right now `foods.db` only holds 30 **sample** generic foods with approximate values. Build the real one with the steps below.

## Run it on your iPhone (Mac, free Apple ID)

Needs Xcode, Node 26 (see `.nvmrc`) and pnpm. One-time setup:

```bash
nvm install && nvm use   # Node 26 from .nvmrc
npm install -g pnpm      # Node 26 no longer bundles corepack
```

```bash
pnpm install
pnpm ios:device         # builds a release build and installs it on the connected iPhone
```

The first time, Xcode needs a signing team: open `ios/oevbody.xcworkspace`, select the `oevbody` target → Signing & Capabilities → Team → your Apple ID.
On the iPhone, trust the developer profile under Settings → General → VPN & Device Management.
With a free Apple ID the install expires after 7 days; just run `pnpm ios:device` again.

After changing `app.json` (app icon, splash, name, plugins), run `pnpm ios:release` instead.
`ios:device` reuses the existing `ios/` folder, so those changes don't show up otherwise.
The rebuild recreates `ios/`, so set the signing team in Xcode again (step above).
If the old icon still shows on the phone, delete the app from the home screen and run it once more.

For day-to-day development: `pnpm ios` (simulator or device dev build), then `pnpm start`.

## Food catalogue

```bash
pnpm foods:download   # Open Food Facts CSV export (official S3 mirror), ~1.6 GB, into tools/food-import/data/ (git-ignored)
pnpm foods:build --off tools/food-import/data/en.openfoodfacts.org.products.csv.gz
```

The build keeps products whose `countries_tags` include Poland and that have a valid barcode plus kcal, protein, carbs and fat.
It normalises everything to per 100 g / 100 ml, drops impossible values, flags labels whose kcal disagree with 4P + 4C + 9F by more than 20%,
and keeps one record per barcode. It writes `assets/db/foods.db` and bumps `src/db/foods/version.ts`, so the app copies the new file on next launch.

Open Food Facts data is © Open Food Facts contributors, under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).
That is fine for a private app; if the app is ever published, credit Open Food Facts and share the derived food table under ODbL.

## AI coach

Training is coach-first. The first time you open the Train tab, the coach asks a few questions in a chat (goal, age, height, weight, daily life, diet, days per week, experience and injuries) and writes your first plan. After that, the big **Ask coach** button at the top of the Train tab lets you ask for changes. The app sends your answers, what you asked for, the current weekly plan and the last 4 weeks of logged sets to a Supabase Edge Function (`supabase/functions/coach`), which asks Claude Haiku 5.5 for next week's plan. You review it, then **Use this plan** replaces the weekly plan (logged workouts are kept). The Anthropic API key stays on Supabase, never in the app.

One-time setup (on the Mac):

1. Create a free Supabase project at supabase.com and note its URL (`https://<ref>.supabase.co`).
2. Create an Anthropic API key at platform.claude.com (Settings → API keys) and add a few dollars of credit. A plan costs well under a cent with Haiku.
3. Install the CLI and deploy:
   ```bash
   brew install supabase/tap/supabase
   supabase login
   supabase link --project-ref <ref>
   openssl rand -hex 24             # prints your COACH_TOKEN; keep it for step 4
   supabase secrets set ANTHROPIC_API_KEY=sk-ant-... COACH_TOKEN=<that token>
   supabase functions deploy coach
   supabase functions deploy food-photo
   ```
4. Create `.env.local` in the repo root (git-ignored):
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
   EXPO_PUBLIC_COACH_TOKEN=<the same COACH_TOKEN>
   ```
5. Rebuild the app (`pnpm ios:device`), since `EXPO_PUBLIC_` values are baked in at build time.

The token only keeps strangers from spending your Anthropic credit; it is inside the app build, so don't share the build. Proper sign-in can replace it later.

## Photo meal logging

On the Today screen each meal has a **Photo** link next to **+ Add**. Take or choose a photo of your plate (and optionally add a note like "fried in butter"). The app shrinks it to 1024 px and sends it to the `food-photo` Edge Function (`supabase/functions/food-photo`), which asks Claude Haiku 5.5 to list the foods, estimate grams and give macros per 100 g. You check the list, fix names and amounts (macros update as you type), untick anything wrong, then **Log** adds each food to the meal. Nothing is logged without your review.

It uses the same Supabase project, `ANTHROPIC_API_KEY`, `COACH_TOKEN` and `.env.local` as the AI coach, so after the coach setup you only need `supabase functions deploy food-photo`. One photo costs well under a cent. Photos are not stored anywhere.

## Camera form check (squats)

On a workout, any squat exercise (e.g. "Back squat", "Przysiady") shows **Count reps with camera**. Prop the phone up, ideally side-on with your whole body in view, and squat. Everything runs on the phone with Apple Vision body pose, no network and no AI cost.

- Each rep is counted out loud, followed by the main thing to fix: "Go deeper" (hip not down to about knee height), "Keep your chest up" (torso leans past 55°), or "Push your knees out" (knees cave in, front view only).
- **Log N reps** adds the set to the workout with the weight you type.
- Native code lives in `modules/pose-camera` (local Expo module); rep and cue logic is in `src/features/form-check/squat.ts`. Rebuild the app (`pnpm ios:release`) after pulling this.

## Themes and appearance

The gear on the Today screen opens **Settings**: **System / Light / Dark** and seven color themes shared with oevFits (Ultraviolet, Hot Pink, Electric Lime, Cyber Aqua, Tangerine, Cobalt, Sunshine). Defaults match oevFits: Ultraviolet, dark. The choice is saved on the phone.

Colors live in `src/constants/theme.ts`; screens use them by role through `useTheme()` (`accent` for fills with `onAccent` on top, `accentText` for links and active tabs, `danger` for errors). Never put a hex color in a screen. The app icon and splash use the oevFits logo colors, #8F5BFF on #0B0B0C.

## Scripts

| Script | What it does |
| --- | --- |
| `pnpm typecheck` | TypeScript |
| `pnpm lint` | ESLint (expo config) |
| `pnpm test` | Jest (app logic) + Node test runner (food import) |
| `pnpm check` | All three above (what the pre-commit hook runs) |
| `pnpm db:generate` | New Drizzle migration after editing `src/db/user/schema.ts` |

## Git hooks and commit messages

`pnpm install` sets up Husky hooks:

- **pre-commit** runs `pnpm check` (typecheck, lint, tests, about 12 s). A failing check blocks the commit.
- **commit-msg** checks the message follows [Conventional Commits](https://www.conventionalcommits.org): `type(scope): summary`,
  e.g. `feat(diet): add photo meal logging`, `fix(train): keep sets after restart`, `chore: bump expo`.
  Types: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `build`, `ci`, `chore`, `style`, `revert`.

Skip them in an emergency with `git commit --no-verify`. CI runs the same checks on every PR.

## Layout

```
src/app/            screens (Expo Router)
src/db/user/        Drizzle schema + client for user.db; migrations in drizzle/
src/db/foods/       opens the bundled foods.db
src/features/food/  search, macro maths, text folding
tools/food-import/  Open Food Facts → foods.db pipeline (runs on Node, not in the app)
```
