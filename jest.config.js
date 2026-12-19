module.exports = {
  preset: 'jest-expo/ios',
  testPathIgnorePatterns: ['/node_modules/', '/tools/', '/supabase/'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
};
