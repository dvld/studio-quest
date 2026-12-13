// ESLint flat configuration (ENG rules tagged `lint`). Prettier is the only authority on style
// (ENG-TS-050), so no formatting rules are enabled here.
//
// The configuration is a factory so the fixture suite in tools/lint-fixtures can run the exact same
// rules against a small tree of deliberately wrong files.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import js from '@eslint/js';
import angular from 'angular-eslint';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

import { parseMatrix } from './tools/arch-check/check-architecture.mjs';
import studioquest from './tools/eslint-rules/studioquest-plugin.mjs';

const KERNEL = 'shared-kernel';

/** Packages that domain libraries must never import (ENG-ARC-002). */
const FORBIDDEN_IN_LIBRARIES = [
  '@angular/*',
  '@aws-amplify/*',
  '@aws-sdk/*',
  'aws-amplify',
  'aws-amplify/*',
  'aws-cdk-lib',
  'aws-cdk-lib/*',
  'aws-lambda',
  'constructs',
  'idb',
  'idb/*',
  'node:*',
];

/** Browser APIs reached only through ports and adapters (ENG-ARC-002, ENG-ARC-005). */
const BROWSER_GLOBALS = [
  'indexedDB',
  'localStorage',
  'sessionStorage',
  'BroadcastChannel',
  'navigator',
  'window',
  'document',
];

const SANITIZER_BYPASS = [
  'bypassSecurityTrustHtml',
  'bypassSecurityTrustScript',
  'bypassSecurityTrustStyle',
  'bypassSecurityTrustUrl',
  'bypassSecurityTrustResourceUrl',
];

const restrictedGlobal = (name, message) => ({ name, message });

function restrictedProperties({ clock }) {
  const bypass = SANITIZER_BYPASS.map((property) => ({
    property,
    message: 'Angular sanitization is not bypassed without an ADR (ENG-SEC-031).',
  }));
  if (!clock) return bypass;
  const message = 'Read the clock, IDs and randomness through ports (ENG-TS-020).';
  return [
    ...bypass,
    { object: 'Date', property: 'now', message },
    { object: 'performance', property: 'now', message },
    { object: 'Math', property: 'random', message },
    { object: 'crypto', property: 'randomUUID', message },
    { object: 'crypto', property: 'getRandomValues', message },
  ];
}

function restrictedSyntax({ clock }) {
  const syntax = [
    {
      selector: 'TSEnumDeclaration',
      message: 'Use a string-literal union instead of enum (ENG-TS-015).',
    },
  ];
  if (clock) {
    syntax.push({
      selector: "NewExpression[callee.name='Date'][arguments.length=0]",
      message: 'new Date() reads the clock. Use the Clock port (ENG-TS-020).',
    });
  }
  return syntax;
}

/** Library names and their allowed library imports, from the single source of truth. */
function readMatrix(root) {
  const path = join(root, 'docs', 'architecture', 'domain-modules.md');
  return parseMatrix(readFileSync(path, 'utf8'));
}

function listFeatures(root) {
  const dir = join(root, 'apps', 'web', 'src', 'app', 'features');
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

const TEST_TIMERS = [
  restrictedGlobal(
    'setTimeout',
    'Do not wait with timers in tests. Use the fake clock or fake timers (ENG-TST-005).',
  ),
  restrictedGlobal(
    'setInterval',
    'Do not wait with timers in tests. Use the fake clock or fake timers (ENG-TST-005).',
  ),
];

/**
 * Build the five restriction rules for one scope.
 * @param {{ clock: boolean, spec: boolean, patterns: object[], paths: object[], globalNames: object[] }} scope
 */
function restrictions({ clock, spec, patterns, paths, globalNames }) {
  return {
    'no-restricted-imports': ['error', { patterns, paths }],
    'no-restricted-globals': ['error', ...globalNames, ...(spec ? TEST_TIMERS : [])],
    'no-restricted-properties': ['error', ...restrictedProperties({ clock: clock && !spec })],
    'no-restricted-syntax': ['error', ...restrictedSyntax({ clock: clock && !spec })],
  };
}

export function createConfig({
  root = dirname(fileURLToPath(import.meta.url)),
  matrixRoot = root,
} = {}) {
  const matrix = readMatrix(matrixRoot);
  const libraries = [...matrix.keys()];
  const features = listFeatures(root);

  const deepLibraryImport = {
    group: ['@studioquest/*/*'],
    message: 'Import a library through its public entry point only (ENG-ARC-004, ENG-TS-030).',
  };
  const vitestPath = {
    name: 'vitest',
    message: 'Import vitest only in *.spec.ts files.',
  };

  const libraryBlocks = libraries.flatMap((library) => {
    const allowed = new Set(matrix.get(library));
    allowed.add(KERNEL);
    allowed.add(library);
    const notAllowed = libraries.filter((other) => !allowed.has(other));
    const patterns = [
      {
        group: FORBIDDEN_IN_LIBRARIES,
        message: 'Domain libraries never import Angular, AWS, idb or Node packages (ENG-ARC-002).',
      },
      deepLibraryImport,
      {
        group: ['**/apps/**', '**/amplify/**'],
        message: 'Libraries never depend on the app or the backend (ENG-ARC-001).',
      },
      ...(notAllowed.length > 0
        ? [
            {
              group: notAllowed.map((other) => `@studioquest/${other}`),
              message: `${library} may not import this library (ENG-ARC-001, ADR-0016).`,
            },
          ]
        : []),
    ];
    const globalNames = BROWSER_GLOBALS.map((name) =>
      restrictedGlobal(
        name,
        'Reach browser APIs through ports and adapters (ENG-ARC-002, ENG-ARC-005).',
      ),
    );
    return [
      {
        name: `studioquest/library/${library}`,
        files: [`libs/${library}/**/*.ts`],
        ignores: [`libs/${library}/**/*.spec.ts`],
        rules: {
          ...restrictions({ clock: true, spec: false, patterns, paths: [vitestPath], globalNames }),
          'no-console': 'error',
          'no-restricted-exports': [
            'error',
            {
              restrictDefaultExports: {
                direct: true,
                named: true,
                defaultFrom: true,
                namedFrom: true,
                namespaceFrom: true,
              },
            },
          ],
        },
      },
      {
        name: `studioquest/library/${library}/spec`,
        files: [`libs/${library}/**/*.spec.ts`],
        rules: {
          ...restrictions({ clock: true, spec: true, patterns, paths: [], globalNames }),
          'no-restricted-exports': [
            'error',
            {
              restrictDefaultExports: {
                direct: true,
                named: true,
                defaultFrom: true,
                namedFrom: true,
                namespaceFrom: true,
              },
            },
          ],
        },
      },
    ];
  });

  const appRoot = 'apps/web/src/app';
  const appPatterns = [
    deepLibraryImport,
    {
      group: ['**/libs/**'],
      message: 'Import libraries through @studioquest/<module> (ENG-ARC-004).',
    },
    {
      group: ['zone.js', 'zone.js/*'],
      message: 'The application is zoneless (ENG-NG-002).',
    },
  ];
  const uiPatterns = [
    ...appPatterns,
    {
      group: [
        'idb',
        'idb/*',
        'aws-amplify',
        'aws-amplify/*',
        '@aws-amplify/*',
        '**/core/adapters/**',
        '**/core/persistence/**',
      ],
      message:
        'Components use core services. Adapters, IndexedDB and the Amplify client stay in core (ENG-NG-024, ENG-NG-025, ENG-ARC-005).',
    },
  ];
  const uiGlobals = ['indexedDB', 'fetch'].map((name) =>
    restrictedGlobal(name, 'Components never call IndexedDB or fetch directly (ENG-NG-025).'),
  );

  const appBlocks = [
    {
      name: 'studioquest/app',
      files: [`${appRoot}/**/*.ts`, 'apps/web/src/**/*.ts'],
      ignores: ['**/*.spec.ts'],
      rules: restrictions({
        clock: false,
        spec: false,
        patterns: appPatterns,
        paths: [vitestPath],
        globalNames: [],
      }),
    },
    {
      name: 'studioquest/app/spec',
      files: ['apps/web/src/**/*.spec.ts'],
      rules: restrictions({
        clock: false,
        spec: true,
        patterns: appPatterns,
        paths: [],
        globalNames: [],
      }),
    },
    {
      name: 'studioquest/app/shared',
      files: [`${appRoot}/shared/**/*.ts`],
      ignores: ['**/*.spec.ts'],
      rules: restrictions({
        clock: false,
        spec: false,
        patterns: uiPatterns,
        paths: [vitestPath],
        globalNames: uiGlobals,
      }),
    },
    {
      name: 'studioquest/app/shared/spec',
      files: [`${appRoot}/shared/**/*.spec.ts`],
      rules: restrictions({
        clock: false,
        spec: true,
        patterns: uiPatterns,
        paths: [],
        globalNames: uiGlobals,
      }),
    },
    ...features.flatMap((feature) => {
      const others = features.filter((other) => other !== feature);
      const patterns = [
        ...uiPatterns,
        ...(others.length > 0
          ? [
              {
                group: others.flatMap((other) => [`**/${other}`, `**/${other}/**`]),
                message:
                  'A feature never imports from another feature. Move shared code to shared/ or a library (ENG-NG-022).',
              },
            ]
          : []),
      ];
      return [
        {
          name: `studioquest/app/feature/${feature}`,
          files: [`${appRoot}/features/${feature}/**/*.ts`],
          ignores: ['**/*.spec.ts'],
          rules: restrictions({
            clock: false,
            spec: false,
            patterns,
            paths: [vitestPath],
            globalNames: uiGlobals,
          }),
        },
        {
          name: `studioquest/app/feature/${feature}/spec`,
          files: [`${appRoot}/features/${feature}/**/*.spec.ts`],
          rules: restrictions({
            clock: false,
            spec: true,
            patterns,
            paths: [],
            globalNames: uiGlobals,
          }),
        },
      ];
    }),
  ];

  const naming = [
    'error',
    { selector: 'default', format: ['camelCase'], leadingUnderscore: 'allow' },
    { selector: 'import', format: null },
    { selector: 'variable', format: ['camelCase', 'UPPER_CASE'], leadingUnderscore: 'allow' },
    {
      selector: 'variable',
      types: ['boolean'],
      format: ['PascalCase'],
      prefix: ['is', 'has', 'can', 'should'],
    },
    {
      selector: 'parameter',
      types: ['boolean'],
      format: ['PascalCase'],
      prefix: ['is', 'has', 'can', 'should'],
    },
    { selector: 'parameter', format: ['camelCase'], leadingUnderscore: 'allow' },
    { selector: 'function', format: ['camelCase'] },
    {
      selector: 'classProperty',
      format: ['camelCase', 'UPPER_CASE'],
      leadingUnderscore: 'allow',
    },
    {
      selector: 'classProperty',
      types: ['boolean'],
      format: ['PascalCase'],
      prefix: ['is', 'has', 'can', 'should'],
    },
    { selector: 'classMethod', format: ['camelCase'] },
    { selector: 'accessor', format: ['camelCase'] },
    { selector: 'enumMember', format: ['UPPER_CASE'] },
    { selector: 'typeLike', format: ['PascalCase'] },
    {
      selector: 'interface',
      format: ['PascalCase'],
      custom: { regex: '^I[A-Z]', match: false },
    },
    // Property names in data shapes, object literals and wire formats follow the data, not the code.
    {
      selector: ['objectLiteralProperty', 'typeProperty', 'objectLiteralMethod', 'typeMethod'],
      format: null,
    },
  ];

  const typescriptRules = {
    '@typescript-eslint/consistent-type-imports': [
      'error',
      { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
    ],
    '@typescript-eslint/naming-convention': naming,
    '@typescript-eslint/no-explicit-any': 'error',
    // Angular components, directives and services are often decorated classes with no members.
    '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
    '@typescript-eslint/no-floating-promises': 'error',
    '@typescript-eslint/no-misused-promises': 'error',
    '@typescript-eslint/no-non-null-assertion': 'error',
    '@typescript-eslint/no-unnecessary-type-assertion': 'error',
    '@typescript-eslint/no-unsafe-assignment': 'error',
    '@typescript-eslint/no-unsafe-call': 'error',
    '@typescript-eslint/no-unsafe-member-access': 'error',
    '@typescript-eslint/no-unsafe-return': 'error',
    // Angular's built-in validators are static functions that never use `this`, and they are
    // passed by reference by design: Validators.required.
    '@typescript-eslint/unbound-method': ['error', { ignoreStatic: true }],
    '@typescript-eslint/prefer-readonly': 'error',
    '@typescript-eslint/switch-exhaustiveness-check': 'error',
    'no-warning-comments': ['error', { terms: ['todo', 'fixme'], location: 'start' }],
  };

  return defineConfig(
    {
      name: 'studioquest/ignores',
      ignores: [
        '**/node_modules/**',
        '**/dist/**',
        '**/coverage/**',
        '**/.angular/**',
        '**/*.generated.ts',
        'tools/lint-fixtures/**',
      ],
    },
    {
      name: 'studioquest/options',
      linterOptions: { reportUnusedDisableDirectives: 'error' },
    },
    {
      name: 'studioquest/typescript',
      files: ['**/*.ts'],
      extends: [js.configs.recommended, tseslint.configs.strictTypeChecked],
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir: root },
      },
      rules: typescriptRules,
    },
    {
      name: 'studioquest/scripts',
      files: ['**/*.{js,mjs,cjs}'],
      extends: [js.configs.recommended, tseslint.configs.disableTypeChecked],
      languageOptions: { globals: { ...globals.node } },
    },
    {
      name: 'studioquest/config-modules',
      files: ['**/*.mts'],
      extends: [
        js.configs.recommended,
        tseslint.configs.recommended,
        tseslint.configs.disableTypeChecked,
      ],
      languageOptions: { globals: { ...globals.node } },
    },
    ...libraryBlocks,
    {
      name: 'studioquest/angular/typescript',
      files: ['apps/web/**/*.ts'],
      extends: [angular.configs.tsRecommended],
      languageOptions: { globals: { ...globals.browser } },
      processor: angular.processInlineTemplates,
      rules: {
        '@angular-eslint/component-selector': [
          'error',
          { type: 'element', prefix: 'app', style: 'kebab-case' },
        ],
        '@angular-eslint/directive-selector': [
          'error',
          { type: 'attribute', prefix: 'app', style: 'camelCase' },
        ],
        '@angular-eslint/prefer-inject': 'error',
        '@angular-eslint/prefer-on-push-component-change-detection': 'error',
        '@angular-eslint/prefer-signals': 'error',
        '@angular-eslint/prefer-standalone': 'error',
      },
    },
    ...appBlocks,
    {
      // ENG-ARC-001: the backend depends on libraries, never on the app. Libraries are imported
      // through their public entry point only. The browser client and idb stay in the app.
      name: 'studioquest/amplify',
      files: ['amplify/**/*.ts'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              deepLibraryImport,
              {
                group: ['**/apps/**', '**/libs/**'],
                message:
                  'The backend imports libraries as @studioquest/<module>, and never the app (ENG-ARC-001).',
              },
              {
                group: ['aws-amplify', 'aws-amplify/*', 'idb', 'idb/*', '@angular/*'],
                message: 'Browser packages do not belong in the backend.',
              },
            ],
          },
        ],
      },
    },
    {
      // ENG-TST-024: end-to-end tests never wait on real time. They wait for observable state.
      name: 'studioquest/e2e',
      files: ['tests/e2e/**/*.ts'],
      rules: {
        'no-restricted-properties': [
          'error',
          {
            property: 'waitForTimeout',
            message:
              'Wait for a condition with expect or expect.poll, never for a fixed time (ENG-TST-024).',
          },
        ],
      },
    },
    {
      name: 'studioquest/angular/templates',
      files: ['apps/web/**/*.html'],
      extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
      plugins: { studioquest },
      rules: {
        '@angular-eslint/template/prefer-control-flow': 'error',
        '@angular-eslint/template/click-events-have-key-events': 'error',
        '@angular-eslint/template/interactive-supports-focus': 'error',
        '@angular-eslint/template/conditional-complexity': ['error', { maxComplexity: 3 }],
        'studioquest/template-signal-reads-only': 'error',
      },
    },
  );
}

export default createConfig();
