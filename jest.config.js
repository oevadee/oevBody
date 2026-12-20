module.exports = {
  preset: 'jest-expo/ios',
  testPathIgnorePatterns: ['/node_modules/', '/tools/', '/supabase/'],
  moduleNameMapper: { '^@/assets/(.*)$': '<rootDir>/assets/$1', '^@/(.*)$': '<rootDir>/src/$1' },
};
