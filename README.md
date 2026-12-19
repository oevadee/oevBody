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

Needs Xcode, and Node 24 (see `.nvmrc`).

```bash
npm install
npm run ios:device      # builds a release build and installs it on the connected iPhone
```

The first time, Xcode needs a signing team: open `ios/oevbody.xcworkspace`, select the `oevbody` target → Signing & Capabilities → Team → your Apple ID.
On the iPhone, trust the developer profile under Settings → General → VPN & Device Management.
With a free Apple ID the install expires after 7 days; just run `npm run ios:device` again.

For day-to-day development: `npm run ios` (simulator or device dev build), then `npm start`.

## Food catalogue

```bash
npm run foods:download   # Open Food Facts CSV export (official S3 mirror), ~1.6 GB, into tools/food-import/data/ (git-ignored)
npm run foods:build -- --off tools/food-import/data/en.openfoodfacts.org.products.csv.gz
```

The build keeps products whose `countries_tags` include Poland and that have a valid barcode plus kcal, protein, carbs and fat.
It normalises everything to per 100 g / 100 ml, drops impossible values, flags labels whose kcal disagree with 4P + 4C + 9F by more than 20%,
and keeps one record per barcode. It writes `assets/db/foods.db` and bumps `src/db/foods/version.ts`, so the app copies the new file on next launch.

Open Food Facts data is © Open Food Facts contributors, under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).
That is fine for a private app; if the app is ever published, credit Open Food Facts and share the derived food table under ODbL.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint (expo config) |
| `npm test` | Jest (app logic) + Node test runner (food import) |
| `npm run db:generate` | New Drizzle migration after editing `src/db/user/schema.ts` |

## Layout

```
src/app/            screens (Expo Router)
src/db/user/        Drizzle schema + client for user.db; migrations in drizzle/
src/db/foods/       opens the bundled foods.db
src/features/food/  search, macro maths, text folding
tools/food-import/  Open Food Facts → foods.db pipeline (runs on Node, not in the app)
```
