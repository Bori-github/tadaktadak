const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');
const fsd = require('eslint-plugin-fsd-lint');
const unicorn = require('eslint-plugin-unicorn').default;
const boundaries = require('eslint-plugin-boundaries');

const fsdLayers = { layers: { pages: { pattern: 'screens' } } };

const filenameCase = (kind, indexName) => ['error', { case: kind, checkDirectories: false, ignore: [indexName] }];

const typescriptRules = {
  'import/no-cycle': 'error',
  'import/no-self-import': 'error',
  'import/no-useless-path-segments': 'error',
  'import/no-unresolved': ['error', { commonjs: true }],

  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/no-unused-vars': 'error',
  '@typescript-eslint/consistent-type-imports': 'error',
  '@typescript-eslint/explicit-module-boundary-types': 'error',
  '@typescript-eslint/no-non-null-assertion': 'warn',
  '@typescript-eslint/ban-ts-comment': ['error', { 'ts-ignore': true, 'ts-nocheck': true, 'ts-expect-error': 'allow-with-description', minimumDescriptionLength: 3 }],
  '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'as', objectLiteralTypeAssertions: 'never' }],
  'no-restricted-syntax': [
    'error',
    { selector: 'TSEnumDeclaration', message: 'enum 대신 `as const` 객체와 유니온 타입을 쓴다' },
    { selector: 'ExportAllDeclaration', message: '`export *` 대신 이름을 지정해 내보낸다' },
  ],
  'prefer-const': 'error',
  'func-style': ['error', 'expression', { allowArrowFunctions: true }],
  'prefer-arrow-callback': 'error',
  eqeqeq: ['error', 'smart'],
  'no-nested-ternary': 'error',

  'unicorn/no-abusive-eslint-disable': 'error',
};

module.exports = [
  ...expoConfig,
  prettierConfig,
  {
    ignores: ['ios/', 'android/', 'targets/*/Assets.xcassets/', 'node_modules/', 'references/', 'storybook-static/'],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { fsd, boundaries, unicorn },
    settings: {
      'boundaries/elements': [
        { type: 'app', pattern: 'src/app' },
        { type: 'shared', pattern: 'src/shared/*' },
        { type: 'segment', pattern: 'src/{screens,widgets,features,entities}/*/*', capture: ['layer', 'slice', 'segment'] },
        { type: 'slice', pattern: 'src/{screens,widgets,features,entities}/*', capture: ['layer', 'slice'] },
      ],
      'boundaries/include': ['src/**/*'],
      'boundaries/files': [{ pattern: 'src/{screens,widgets,features,entities}/*/index.{ts,tsx}', category: 'slice-api' }],
    },
    rules: {
      'fsd/forbidden-imports': ['error', fsdLayers],
      'fsd/no-cross-slice-dependency': ['error', fsdLayers],
      'fsd/no-public-api-sidestep': ['error', { publicApi: { allowSegmentImports: true, enforceShared: true } }],
      'fsd/no-relative-imports': ['error', { ...fsdLayers, allowSameSlice: true }],
      'fsd/ordered-imports': ['error', fsdLayers],

      'boundaries/no-unknown-files': 'error',
      'boundaries/dependencies': [
        'error',
        {
          default: 'allow',
          policies: [
            {
              from: { element: { type: 'segment' } },
              disallow: { to: { element: { type: 'slice', captured: { layer: '{{ from.element.captured.layer }}', slice: '{{ from.element.captured.slice }}' } } } },
              message: '자기 슬라이스의 index 대신 상대 경로로 import한다',
            },
          ],
        },
      ],

      ...typescriptRules,

      'react/jsx-no-leaked-render': 'error',
      'react-hooks/no-deriving-state-in-effects': 'error',
    },
  },
  {
    files: ['src/{screens,widgets,features,entities}/*/*/**/index.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [...typescriptRules['no-restricted-syntax'], { selector: 'Program', message: '슬라이스 index는 슬라이스 루트 `index.ts` 하나만 둔다' }],
    },
  },
  {
    files: ['modules/**/*.ts'],
    plugins: { unicorn },
    rules: {
      ...typescriptRules,

      // 네이티브 모듈 클래스 이름을 그대로 씀. `expo-haptics`의 `ExpoHaptics.ts`가 선례
      'unicorn/filename-case': filenameCase('pascalCase', 'index.ts'),
    },
  },
  {
    files: ['src/**/*.tsx'],
    plugins: { unicorn },
    rules: { 'unicorn/filename-case': filenameCase('pascalCase', 'index.tsx') },
  },
  {
    files: ['src/**/*.ts'],
    plugins: { unicorn },
    rules: { 'unicorn/filename-case': filenameCase('camelCase', 'index.ts') },
  },
];
