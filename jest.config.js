module.exports = {
  preset: 'jest-expo/ios',
  testPathIgnorePatterns: ['/node_modules/', '/tools/', '/web/', '/supabase/'],
  // jest-expo's own list, plus the design system, which ships TypeScript source.
  transformIgnorePatterns: [
    '/node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|expo|@expo|@expo-google-fonts|react-navigation|@react-navigation|standard-navigation|oev-design-system))',
    '/node_modules/react-native-reanimated/plugin/',
    '/node_modules/@react-native/babel-preset/',
  ],
  moduleNameMapper: { '^@/assets/(.*)$': '<rootDir>/assets/$1', '^@/(.*)$': '<rootDir>/src/$1' },
};
