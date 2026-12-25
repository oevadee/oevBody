// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['drizzle/*', 'dist/*', 'web/.next/*', 'web/next-env.d.ts', 'supabase/functions/*'],
  },
  {
    // jest.mock factories are hoisted above imports, so they have to require() what they use.
    files: ['**/__tests__/**'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
]);
