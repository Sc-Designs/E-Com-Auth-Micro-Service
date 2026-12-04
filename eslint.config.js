// eslint.config.js
/**
 * Production-grade ESLint config for Node.js backend using ES6
 */
export default {
  root: true, // Stop ESLint from looking for parent configs
  parserOptions: {
    ecmaVersion: 2025, // Latest ECMAScript
    sourceType: 'module', // Enable ES6 imports/exports
  },
  env: {
    node: true, // Node.js global variables
    es2025: true,
    jest: true, // If using Jest for tests
  },
  extends: [
    'eslint:recommended', // Recommended core ESLint rules
    'plugin:import/recommended', // Import/export handling
    'plugin:prettier/recommended', // Prettier integration
  ],
  plugins: ['import', 'prettier'],
  rules: {
    // Best practices
    'no-console': 'warn', // Warn about console logs
    'no-debugger': 'error', // Disallow debugger
    'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }], // Ignore unused vars starting with _

    // ES6+ and import rules
    'import/order': [
      'warn',
      {
        groups: [['builtin', 'external'], 'internal', ['parent', 'sibling', 'index']],
        'newlines-between': 'always',
        alphabetize: { order: 'asc', caseInsensitive: true },
      },
    ],

    // Prettier formatting
    'prettier/prettier': [
      'error',
      {
        singleQuote: true,
        semi: true,
        endOfLine: 'auto',
      },
    ],
  },
  settings: {
    'import/resolver': {
      node: {
        extensions: ['.js', '.mjs', '.cjs'],
      },
    },
  },
  ignorePatterns: [
    'node_modules/',
    'dist/',
    'build/',
    'coverage/',
    '*.config.js', // Optional: ignore config files
  ],
};
