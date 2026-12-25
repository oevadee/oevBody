This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

This project uses **pnpm** (`pnpm-lock.yaml`, hoisted `node_modules`). Use `pnpm` for scripts and `pnpm exec`/`pnpm dlx` instead of `npx`; never commit a `package-lock.json`.

```bash
pnpm expo install <package> # in apps/mobile. ALWAYS use instead of pnpm add — resolves SDK-compatible versions
pnpm start                  # start the dev server
pnpm lint                   # lint
pnpm typecheck              # typecheck
pnpm dlx expo-doctor        # diagnose dependency and config issues
pnpm expo install --fix     # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. In `apps/mobile`, routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `pnpm dlx eas-cli@latest <command>`; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `pnpm expo run:ios` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## This project

- The design comes from [oevDesignSystem](https://github.com/oevadee/oevDesignSystem), shared with oevFits. Read `node_modules/oev-design-system/GUIDE.md` before any UI work. Change a shared component there, not here.
- `src/components/` holds what only oevBody needs: `Input` (a text field with normal capitals and autocorrect), `Field` (a label above something else than a text field), `Label` (a small bold line), `Tap` (a pressable that fades) and `TabStack` (the header of every tab, with the profile). Cards, rows, search, loading, long forms and modals come from the design system. Sizes the shared scale lacks are named in `src/constants/figures.ts`; don't add others in a screen.
- `apps/mobile/` is the iPhone app (iOS 27+). Don't add Android or web code paths there. Paths below that start with `src/` are in it.
- `apps/web/` is the web app: Next.js (App Router), with `oev-design-system/web`. The session is only in the browser, so a page is a small file in `apps/web/src/app/` that shows a client component from `apps/web/src/screens/`.
- `packages/core/` holds the rules and calls that both apps share, imported as `@oevbody/core/<file>`. It never imports React, React Native, Expo or the phone's database.
- Next.js changes often: check `node_modules/next/dist/docs/` before using an API from memory.
- `src/app/(tabs)/` holds only the first screen of each tab. Everything that opens from one lives beside `(tabs)`, over the tab bar, as in oevFits.
- What the iPhone and the web ask of the account is in `packages/core/src/account/calls.ts`, once for both. Name, username and picture are shared by every oev app.
- Two databases: `foods.db` (read-only catalogue built by `tools/food-import`, bundled as an asset) and `user.db` (Drizzle, `src/db/user/schema.ts`). Never write user data into `foods.db`.
- Accounts and server functions belong to [oevDB](https://github.com/oevadee/oevDB), shared with Adi's other apps. Change them there. Food and training on the web are saved in the account. On the iPhone they are in `user.db`, and `src/features/sync` keeps that and the account the same. Screens only read and write `user.db`. After adding a column or table that should sync, change `packages/core/src/sync/rows.ts` and `src/features/sync/local.ts` too, and oevDB first. A `DELETE` on a whole table needs a `WHERE`, or no listener hears of it.
- After changing `src/db/user/schema.ts`, run `pnpm db:generate` and commit the new files in `apps/mobile/drizzle/`.
- Macros are always computed from catalogue values × amount; log rows store a snapshot.
- Node 26 (`.nvmrc`). Expo SDK 58 pins React Native, React, Reanimated etc.; only bump those with an SDK upgrade. ESLint stays on 9 until eslint-plugin-react supports 10.

## Commits and branches

The same in every oev repository, apart from the scopes and the last line. Change it in all of them.

- Conventional Commits: `type(scope): summary`. The scope is the part that changed, such as `web`, `diet`, `train` or `deps`. commitlint checks them on every commit and pull request.
- One commit is one idea, with its test. Say why in the body when the subject does not make it obvious.
- The default branch is `master`.
- Name a branch after what it delivers: `feat/<name>`, `fix/<name>`, `refactor/<name>`, `docs/<name>`, `chore/<name>`. Never `claude/…`.
- One branch and pull request per topic, always from the latest `master`.
- Before finishing: `pnpm check` (typecheck, lint, tests). The Husky hook runs it on every push.
