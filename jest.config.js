module.exports = {
  preset: 'jest-expo/ios',
  testPathIgnorePatterns: ['/node_modules/', '/tools/'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
};
