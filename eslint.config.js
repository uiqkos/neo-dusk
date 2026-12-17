import js from '@eslint/js';
import globals from 'globals';

export default [
  {
    ignores: [
      'node_modules/',
      '.backup/',
      '.demos/',
      'Neo Dusk.html',
      'References/',
      'Neo Dusk — Материалы/',
      'media/',
    ],
  },
  js.configs.recommended,
  {
    files: ['src/**/*.js'],
    languageOptions: {globals: globals.browser},
  },
  {
    files: ['tools/**/*.mjs', 'eslint.config.js'],
    languageOptions: {globals: {...globals.node, ...globals.browser, demo: 'readonly'}},
  },
  {
    rules: {
      'no-unused-vars': ['error', {args: 'none', caughtErrors: 'none'}],
      'no-empty': ['error', {allowEmptyCatch: true}],
    },
  },
];
