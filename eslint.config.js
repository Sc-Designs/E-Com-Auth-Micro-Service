import js from '@eslint/js';
import globals from 'globals';
import importPlugin from 'eslint-plugin-import-x';
import prettierRecommended from 'eslint-plugin-prettier/recommended';

export default [
  // Ignore generated and dependency files
  {
    ignores: ['node_modules/**', 'dist/**', 'build/**', 'coverage/**', '*.config.js'],
  },

  // ESLint recommended rules
  js.configs.recommended,

  // Import/export rules
  importPlugin.flatConfigs.recommended,

  // Prettier integration
  prettierRecommended,

  // Main Node.js configuration
  {
    files: ['**/*.js', '**/*.mjs', '**/*.cjs'],

    languageOptions: {
      ecmaVersion: 2025,
      sourceType: 'module',
      globals: globals.node,
    },

    settings: {
      'import-x/resolver': {
        node: {
          extensions: ['.js', '.mjs', '.cjs'],
        },
      },
    },

    rules: {
      'no-console': 'warn',
      'no-debugger': 'error',

      'no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
        },
      ],

      'import-x/order': [
        'warn',
        {
          groups: [['builtin', 'external'], 'internal', ['parent', 'sibling', 'index']],
          'newlines-between': 'always',
          alphabetize: {
            order: 'asc',
            caseInsensitive: true,
          },
        },
      ],

      'prettier/prettier': [
        'error',
        {
          singleQuote: true,
          semi: true,
          endOfLine: 'auto',
        },
      ],
    },
  },

  // Jest globals only inside test files
  {
    files: ['**/*.test.js', '**/__test__/**/*.js', '**/*.setup.js'],

    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },
    },
  },
];
