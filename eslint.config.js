// Lint rules for the whole workspace. docs/coding-standards.md explains each choice; read it before
// turning a rule off. Existing violations of the strict rules are recorded in eslint-suppressions.json:
// new code must pass, and `just lint-prune` shrinks the file as old code is fixed. Never add to it by hand.
import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import partyhq from './scripts/eslint/design-tokens.js';

const sourceFiles = ['**/*.{ts,tsx}'];
const testFiles = ['**/*.test.{ts,tsx}', '**/test-helpers.ts'];
// Build configs and scripts sit outside every package's tsconfig, so they get syntax rules only.
const toolingFiles = ['*.{js,mjs}', 'scripts/**', 'apps/web/vite.config.ts', 'apps/web/precompress.ts', 'apps/web/publicHosts.ts', 'apps/web/scripts/**'];

// Import boundaries between packages. Each pattern's message says why the boundary exists. A file gets one
// `no-restricted-imports` setting (a later block replaces an earlier one), so each block lists every pattern its files need.
const noDb = { group: ['@playgiving/db', '@playgiving/db/*'], message: 'Only the server uses the database. Shared shapes live in @playgiving/shared.' };
const noNode = { regex: '^node:', message: 'This code runs in the browser. Keep Node built-ins in the server.' };
const noServer = { regex: '(^|/)server/src', message: 'The web app talks to the server over HTTP and the socket only.' };
const onlyLucide = {
  group: ['react-icons', 'react-icons/*', '@heroicons/*', '@phosphor-icons/*', '@tabler/icons*', '@radix-ui/react-icons', '@mui/icons-material'],
  message: 'Icons come from lucide-react only (docs/design-system.md, "Icons and illustration").',
};
const restrict = (files, patterns) => ({ files, rules: { 'no-restricted-imports': ['error', { patterns }] } });

export default tseslint.config(
  // Agents' git worktrees are whole second copies of the repo; game templates and public/ are data, not code.
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      'packages/db/drizzle/**',
      'data/**',
      'logs/**',
      '.audit/**',
      '.tools/**',
      'apps/web/public/**',
      'apps/server/game-templates/**',
      '.claude/worktrees/**',
    ],
  },
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  js.configs.recommended,
  comments.recommended,
  // An eslint-disable must say why, after `--`, and name the rule it turns off.
  {
    rules: {
      '@eslint-community/eslint-comments/require-description': ['error', { ignore: ['eslint-enable'] }],
      '@eslint-community/eslint-comments/no-unlimited-disable': 'error',
    },
  },
  {
    files: sourceFiles,
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname }, globals: globals.node },
    rules: {
      // The codebase models data with `type`, never `interface`.
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      // `${count} players` is fine; `${undefined}` and `${object}` are bugs.
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true, allowBoolean: true }],
      // `onClick={() => setOpen(false)}` is the house style for handlers.
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none', ignoreRestSiblings: true }],
      // French catalogs use narrow no-break spaces before punctuation on purpose.
      'no-irregular-whitespace': ['error', { skipStrings: true, skipTemplates: true }],
      eqeqeq: ['error', 'smart'],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'max-lines': ['error', { max: 800, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    files: testFiles,
    rules: {
      // Tests read HTTP responses as untyped JSON and index fixtures they just made.
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      'max-lines': 'off',
    },
  },
  {
    files: ['apps/server/src/**', 'packages/*/src/**'],
    ignores: testFiles,
    rules: { 'no-console': 'off' },
  },
  { files: ['apps/web/**/*.{ts,tsx}'], extends: [reactHooks.configs.flat.recommended], languageOptions: { globals: globals.browser } },
  // The design system's mechanical rules (docs/design-guidelines.md). Catalogs hold words, not classes.
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    ignores: ['**/i18n/messages/**'],
    plugins: { partyhq },
    rules: { 'partyhq/design-tokens': 'error' },
  },
  { files: toolingFiles, extends: [tseslint.configs.disableTypeChecked], languageOptions: { globals: globals.node }, rules: { 'no-console': 'off' } },

  restrict(['packages/shared/**'], [noDb, noNode, { regex: '(^|/)apps/', message: 'packages/shared is imported by the apps, never the other way round.' }]),
  restrict(['apps/web/src/**'], [noDb, noNode, noServer, onlyLucide]),
);
