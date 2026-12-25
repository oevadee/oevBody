# oevBody

Personal iPhone app for tracking diet and training. Expo SDK 58 (React Native 0.88), iOS 27+, iPhone only.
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

The first time, Xcode needs a signing team: open `apps/mobile/ios/oevbody.xcworkspace`, select the `oevbody` target → Signing & Capabilities → Team → your Apple ID.
On the iPhone, trust the developer profile under Settings → General → VPN & Device Management.
With a free Apple ID the install expires after 7 days; just run `pnpm ios:device` again.

After changing `apps/mobile/app.json` (app icon, splash, name, plugins), run `pnpm ios:release` instead.
`ios:device` reuses the existing `apps/mobile/ios/` folder, so those changes don't show up otherwise.
The rebuild recreates it, so set the signing team in Xcode again (step above).
If the old icon still shows on the phone, delete the app from the home screen and run it once more.

For day-to-day development: `pnpm ios` (simulator or device dev build), then `pnpm start`.

## Web app

`apps/web/` holds the web app: `pnpm web` starts it on http://localhost:5175. It shares the rules for macros, plans and dates with the iPhone app, in `packages/core/`.
Everything in it belongs to the oev account and is kept in the schema `body` of [oevDB](https://github.com/oevadee/oevDB): a change shows at once, is then sent, and is taken back when that fails. The iPhone app syncs with the same tables once you sign in.

## Sync

The iPhone app works on its own database and without a connection. Signed in, `apps/mobile/src/features/sync` compares that database with how it looked before, sends what changed, and takes over what changed on the web: when the app opens, and a second after each change. The newest change of a row wins. The first time, when the phone and the account have different weekly plans, the app asks which one to keep. Weight and your onboarding stay on the phone.

Without settings it talks to the live oevDB. For a local one (`pnpm db:start` in oevDB), copy `apps/web/.env.example` to `apps/web/.env.local` and fill in the key.

The food search uses `apps/mobile/assets/db/foods.db` too: `apps/web/src/app/catalogue.json/route.ts` turns it into one file that the browser loads. Vercel builds the site with `apps/web` as its root directory, see `apps/web/vercel.json`.

`pnpm test:web` opens the website in a browser and tests it, without a database. It needs Chromium once: `pnpm --filter @oevbody/web exec playwright install chromium`.

## Food catalogue

```bash
pnpm foods:download   # Open Food Facts CSV export (official S3 mirror), ~1.6 GB, into tools/food-import/data/ (git-ignored)
pnpm foods:build --off tools/food-import/data/en.openfoodfacts.org.products.csv.gz
```

The build keeps products whose `countries_tags` include Poland and that have a valid barcode plus kcal, protein, carbs and fat.
It normalises everything to per 100 g / 100 ml, drops impossible values, flags labels whose kcal disagree with 4P + 4C + 9F by more than 20%,
and keeps one record per barcode. It writes `apps/mobile/assets/db/foods.db` and bumps `apps/mobile/src/db/foods/version.ts`, so the app copies the new file on next launch.

Open Food Facts data is © Open Food Facts contributors, under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).
The web app credits Open Food Facts on its Foods page, and the derived food table is in this repository.

## AI coach

Training is coach-first. The first time you open the Train tab, the coach asks a few questions in a chat (goal, age, height, weight, daily life, diet, days per week, experience and injuries) and writes your first plan. After that, the big **Ask coach** button at the top of the Train tab lets you ask for changes. The app sends your answers, what you asked for, the current weekly plan and the last 4 weeks of logged sets to the server function `coach` in oevDB, which asks Claude Haiku 5.5 for next week's plan. You review it, then **Use this plan** replaces the weekly plan (logged workouts are kept). The Anthropic API key stays on Supabase, never in the app.

The coach and photo logging need an account: sign in on the first start, on your profile or in **Settings**. One account works in oevBody, oevFits and oevPets. Each person gets 20 plans and 40 photos a day, so that nobody can empty your Anthropic credit.

One-time setup: put the database and the functions online as [oevDB](https://github.com/oevadee/oevDB) says, with an Anthropic API key from platform.claude.com (Settings → API keys) as the secret `ANTHROPIC_API_KEY`. A plan costs well under a cent with Haiku.

A build talks to the live oevDB without any setup. For another database, put its values in `apps/mobile/.env.local` (git-ignored) and rebuild, as they are baked in. Never put a secret key there:

```
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_KEY=<the local publishable key>
```

## Photo meal logging

On the Today screen each meal has a **Photo** link next to **+ Add**. Take or choose a photo of your plate (and optionally add a note like "fried in butter"). The app shrinks it to 1024 px and sends it to the server function `food-photo` in oevDB, which asks Claude Haiku 5.5 to list the foods, estimate grams and give macros per 100 g. You check the list, fix names and amounts (macros update as you type), untick anything wrong, then **Log** adds each food to the meal. Nothing is logged without your review.

It needs the same setup and account as the AI coach. One photo costs well under a cent. Photos are not stored anywhere.

## Camera form check (squats)

On a workout, any squat exercise (e.g. "Back squat", "Przysiady") shows **Count reps with camera**. Prop the phone up, ideally side-on with your whole body in view, and squat. Everything runs on the phone with Apple Vision body pose, no network and no AI cost.

- Each rep is counted out loud, followed by the main thing to fix: "Go deeper" (hip not down to about knee height), "Keep your chest up" (torso leans past 55°), or "Push your knees out" (knees cave in, front view only).
- **Log N reps** adds the set to the workout with the weight you type.
- Native code lives in `apps/mobile/modules/pose-camera` (local Expo module); rep and cue logic is in `apps/mobile/src/features/form-check/squat.ts`. Rebuild the app (`pnpm ios:release`) after pulling this.

## Themes and appearance

The button at the top right of every tab opens your **profile**: picture, name, username and three numbers, the same picture and name as in oevFits and oevPets. **Settings** is one step further: **Dark / Light / System** and seven color themes (Ultraviolet, Hot Pink, Electric Lime, Cyber Aqua, Tangerine, Cobalt, Sunshine). The default is Ultraviolet, dark. Signed in, the choice goes to your account and applies in oevFits and oevPets too, and theirs applies here. Signed out, it stays on the phone. The app icon follows the theme; iOS shows its own alert when it changes.

The themes, text sizes, spacing and shared components come from [oevDesignSystem](https://github.com/oevadee/oevDesignSystem), the same ones oevFits uses. Its `GUIDE.md` says which color and component to use when. The app icons are in `apps/mobile/assets/icons`: a light and a dark one for each theme, and one that iOS tints.

## Scripts

| Script | What it does |
| --- | --- |
| `pnpm typecheck` | TypeScript |
| `pnpm lint` | ESLint (Expo rules), the website included |
| `pnpm test` | Jest (iPhone app), Vitest (website and shared rules) and Node test runner (food import) |
| `pnpm check` | All three above (what the pre-push hook runs) |
| `pnpm db:generate` | New Drizzle migration after editing `apps/mobile/src/db/user/schema.ts` |

## Git hooks and commit messages

`pnpm install` sets up Husky hooks:

- **pre-push** runs `pnpm check` (typecheck, lint, tests, about 12 s). A failing check blocks the push.
- **commit-msg** checks the message follows [Conventional Commits](https://www.conventionalcommits.org): `type(scope): summary`,
  e.g. `feat(diet): add photo meal logging`, `fix(train): keep sets after restart`, `chore: bump expo`.
  Types: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `build`, `ci`, `chore`, `style`, `revert`.

Skip them in an emergency with `git commit --no-verify`. CI runs the same checks on every PR.

## Layout

```
apps/mobile/        the iPhone app (Expo)
  src/app/          screens (Expo Router)
  src/db/user/      Drizzle schema + client for user.db; migrations in drizzle/
  src/db/foods/     opens the bundled foods.db
apps/web/           the website (Next.js)
packages/core/      rules and calls that both share: macros, plans, dates, account
tools/food-import/  Open Food Facts → foods.db pipeline (runs on Node, not in the app)
```
