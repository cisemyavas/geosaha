const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  ...expoConfig,
  {
    ignores: ['node_modules/', 'dist/', '.expo/'],
  },
  {
    // `jest.mock` factories are hoisted above imports, so they can only reach
    // a helper through `require`.
    files: ['**/__tests__/**/*.{ts,tsx}', '**/*-test.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
]);
