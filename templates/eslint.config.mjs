// eslint.config.mjs — the agent-craft rules a linter can enforce.
//
// Copy this file into a repo that has no linter, or merge its blocks into the repo's own
// flat config; /agent-craft:setup does either. Every rule here is written in the
// agent-craft skills. This file enforces them; it is not where they are defined.
// Needs eslint and typescript-eslint, with a TypeScript version typescript-eslint supports.
import tseslint from 'typescript-eslint';

// Adjust every glob below to the repo's layout.
const IGNORED = ['**/.next/', '**/dist/', '**/build/', '**/out/', '**/coverage/'];
const SOURCE_FILES = ['**/*.{ts,tsx}'];
const TEST_FILES = ['**/*.test.{ts,tsx}'];

// The only files that may hold what the rules below forbid everywhere else.
const DEFAULT_EXPORT_FILES = [
  '**/app/**/{page,layout,template,default,loading,error,global-error,not-found}.tsx',
  '**/app/**/{forbidden,unauthorized}.tsx',
  '**/app/**/{sitemap,robots,manifest,opengraph-image,twitter-image,icon,apple-icon}.{ts,tsx}',
  '**/{middleware,proxy}.ts',
];
const SERVER_ENTRY_FILES = ['**/app/**/{page,layout}.tsx'];
const IMAGE_RESPONSE_FILES = ['**/app/**/{opengraph-image,twitter-image,icon,apple-icon}.tsx'];
const HTTP_CLIENT_FILES = ['**/lib/http.ts', '**/lib/*-http.ts'];
const ENV_FILES = ['**/env.ts'];
const DIRECTIVE_REEXPORT_FILES = ['**/components/motion.ts'];
const CONFIG_FILES = ['**/*.config.ts'];

const NO_ENUM = {
  selector: 'TSEnumDeclaration',
  message: 'No enum. Use a string-literal union, or an `as const` object with `keyof typeof`.',
};
const NO_UNBOUNDED_LOOP = {
  selector:
    ':matches(WhileStatement, DoWhileStatement)[test.type="Literal"], ForStatement:not([test])',
  message: 'Every loop has a fixed bound.',
};
const NO_MODULE_LET = {
  selector: ':matches(Program, ExportNamedDeclaration) > VariableDeclaration[kind="let"]',
  message: 'No module-level `let`. Build the value once as a `const`.',
};
const NO_DECORATOR = { selector: 'Decorator', message: 'No decorators.' };
const NO_INLINE_STYLE = {
  selector: 'JSXAttribute[name.name="style"]',
  message: 'No inline `style`. Use utility classes and theme tokens.',
};
const INLINE_TYPE = ':matches(ObjectPattern, Identifier) > TSTypeAnnotation > TSTypeLiteral';
const NO_INLINE_PARAM_TYPE = {
  selector: `:function > ${INLINE_TYPE}, :function > AssignmentPattern > ${INLINE_TYPE}`,
  message: 'Declare the shape as a named interface above, then reference it.',
};
const NO_PROCESS_ENV = {
  selector: 'MemberExpression[object.name="process"][property.name="env"]',
  message: '`process.env` is read only in env.ts.',
};
const NO_DEFAULT_EXPORT = {
  selector: 'ExportDefaultDeclaration, ExportSpecifier[exported.name="default"]',
  message: 'Named exports only. Default exports are for the files a framework requires them in.',
};
const NO_REEXPORT = {
  selector: 'ExportAllDeclaration, ExportNamedDeclaration[source.type="Literal"]',
  message: 'No re-exports. Import every symbol from the file that defines it.',
};
const NO_CLIENT_DIRECTIVE = {
  selector: 'Program > ExpressionStatement[directive="use client"]',
  message: "A page or layout stays a server component. Put 'use client' on the leaf that needs it.",
};
// ESLint has no core rule for file names, so these two report the whole file.
const NO_INDEX_FILE = {
  selector: 'Program',
  message: 'No index files. Name the file for its one concept.',
};
const NO_NAME_OUTSIDE_KEBAB_CASE = {
  selector: 'Program',
  message: 'Filenames are kebab-case: submit-button.tsx.',
};

const RESTRICTED = [
  NO_ENUM,
  NO_UNBOUNDED_LOOP,
  NO_MODULE_LET,
  NO_DECORATOR,
  NO_INLINE_STYLE,
  NO_INLINE_PARAM_TYPE,
  NO_PROCESS_ENV,
  NO_DEFAULT_EXPORT,
  NO_REEXPORT,
];

// A later block replaces `no-restricted-syntax` whole; ESLint never merges the lists.
// So a block that lifts a restriction for some files sets the full list minus that one.
const restrictedExcept = (...lifted) => [
  'error',
  ...RESTRICTED.filter((restriction) => !lifted.includes(restriction)),
];

export default [
  { ignores: IGNORED },
  {
    files: SOURCE_FILES,
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { projectService: true },
    },
    plugins: { '@typescript-eslint': tseslint.plugin },
    rules: {
      // Reading shape: dependency order, braces follow the line.
      '@typescript-eslint/no-use-before-define': ['error', { ignoreTypeReferences: false }],
      curly: ['error', 'multi-line', 'consistent'],

      // Power of Ten 1: simple control flow.
      'no-else-return': ['error', { allowElseIf: false }],
      'no-nested-ternary': 'error',

      // Power of Ten 4: a function fits on one screen, a file holds one concept.
      'max-lines-per-function': ['error', { max: 60 }],
      'max-lines': ['error', { max: 300 }],

      // Power of Ten 5: a switch over a union handles every member.
      '@typescript-eslint/switch-exhaustiveness-check': 'error',

      // Power of Ten 7: no floating promises; `void` marks a deliberate one.
      '@typescript-eslint/no-floating-promises': 'error',

      // Power of Ten 8: no metaprogramming, no casts except `as const`.
      // A cast a library type forces takes a disable comment that says why.
      'no-eval': 'error',
      '@typescript-eslint/no-implied-eval': 'error',
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],

      // Power of Ten 10: zero warnings.
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': 'error',

      // Naming and types: `interface` for object shapes, PascalCase, no `I` prefix.
      '@typescript-eslint/consistent-type-definitions': ['error', 'interface'],
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: ['interface', 'typeAlias'],
          format: ['PascalCase'],
          custom: { regex: '^I[A-Z][a-z]', match: false },
        },
      ],

      // Boundaries: one http client, one env file, direct imports, named exports.
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Every request goes through the http client.' },
      ],
      'no-restricted-syntax': restrictedExcept(),
    },
  },

  // Each block below changes the rules for the files that are an exception's home.
  // A file that matches several blocks gets the last one, so the order matters.
  {
    files: DEFAULT_EXPORT_FILES,
    rules: { 'no-restricted-syntax': restrictedExcept(NO_DEFAULT_EXPORT) },
  },
  {
    files: SERVER_ENTRY_FILES,
    rules: {
      'no-restricted-syntax': [...restrictedExcept(NO_DEFAULT_EXPORT), NO_CLIENT_DIRECTIVE],
    },
  },
  {
    // ImageResponse markup has no stylesheet: it is styled inline.
    files: IMAGE_RESPONSE_FILES,
    rules: { 'no-restricted-syntax': restrictedExcept(NO_DEFAULT_EXPORT, NO_INLINE_STYLE) },
  },
  {
    files: ENV_FILES,
    rules: { 'no-restricted-syntax': restrictedExcept(NO_PROCESS_ENV) },
  },
  {
    // The one allowed re-export: it adds a directive the source lacks.
    files: DIRECTIVE_REEXPORT_FILES,
    rules: { 'no-restricted-syntax': restrictedExcept(NO_REEXPORT) },
  },
  {
    // A tool's config file follows the tool: it exports a default and may read process.env.
    files: CONFIG_FILES,
    rules: { 'no-restricted-syntax': restrictedExcept(NO_PROCESS_ENV, NO_DEFAULT_EXPORT) },
  },
  {
    files: HTTP_CLIENT_FILES,
    rules: { 'no-restricted-globals': 'off' },
  },
  {
    // A `describe` block is a list of cases, not one function to read.
    files: TEST_FILES,
    rules: { 'max-lines-per-function': 'off' },
  },
  {
    files: ['**/index.{ts,tsx}'],
    rules: { 'no-restricted-syntax': [...restrictedExcept(), NO_INDEX_FILE] },
  },
  {
    files: ['**/*[A-Z]*.{ts,tsx}', '**/*_*.{ts,tsx}'],
    rules: { 'no-restricted-syntax': [...restrictedExcept(), NO_NAME_OUTSIDE_KEBAB_CASE] },
  },
];
