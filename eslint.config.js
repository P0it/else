import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import elseUi from './eslint/else-ui-rules.js';

export default tseslint.config(
   { ignores: ['dist', '.reference', 'node_modules', 'test-results', 'playwright-report', '.superpowers', 'else-handoff-v03'] },
   {
      files: ['**/*.{ts,tsx,js,mjs}'],
      extends: [js.configs.recommended, ...tseslint.configs.recommended],
      languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { ...globals.browser, ...globals.node } },
      plugins: { 'react-hooks': reactHooks },
      rules: {
         'react-hooks/rules-of-hooks': 'error',
         'react-hooks/exhaustive-deps': 'warn',
         '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      },
   },
   // Vendored shadcn/Circle primitives: keep close to upstream (MIT). Governance via tests/unit/vendored-ui.test.tsx.
   {
      files: ['src/ui/**/*.{ts,tsx}'],
      rules: { '@typescript-eslint/no-explicit-any': 'off', 'react-hooks/exhaustive-deps': 'off' },
   },
   // else/ui governance: feature-facing code must consume tokens.
   {
      files: ['src/features/**/*.{ts,tsx}', 'src/patterns/**/*.{ts,tsx}', 'src/layouts/**/*.{ts,tsx}', 'src/brand/**/*.{ts,tsx}', 'src/app/**/*.{ts,tsx}'],
      plugins: { 'else-ui': elseUi },
      rules: { 'else-ui/no-raw-visual-values': 'error' },
   }
);
