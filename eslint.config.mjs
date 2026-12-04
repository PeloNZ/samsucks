// Finds web APIs and built-ins that Chromium 56 (Tizen 4.0) lacks. esbuild lowers syntax but adds
// no polyfills. Biome does the general lint and the format, so this config has no other rules.
// The Chromium target is `browserslist` in package.json.
import compat from 'eslint-plugin-compat';
import esX from 'eslint-plugin-es-x';

// Syntax that esbuild lowers to Chromium 56. scripts/check.sh also bundles with --target=chrome56.
const loweredSyntax = [
  'no-dynamic-import',
  'no-rest-spread-properties',
  'no-optional-chaining',
  'no-nullish-coalescing-operators',
  'no-logical-assignment-operators',
  'no-optional-catch-binding',
  'no-async-iteration',
  'no-class-fields',
  'no-class-static-block',
  'no-private-in',
  'no-numeric-separators',
  'no-exponential-operators',
  'no-async-functions',
  'no-trailing-function-commas',
  'no-hashbang',
  'no-import-meta',
  'no-json-superset',
  'no-malformed-template-literals',
].filter(name => name in esX.rules);

const noNew = ['es2018', 'es2019', 'es2020', 'es2021', 'es2022', 'es2023', 'es2024', 'es2025', 'esnext'];

export default [
  { ignores: ['app/js/vendor/**'] },
  {
    files: ['app/js/**/*.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    plugins: { 'es-x': esX },
    rules: {
      ...Object.assign({}, ...noNew.map(v => esX.configs[`flat/no-new-in-${v}`].rules)),
      ...Object.fromEntries(loweredSyntax.map(name => [`es-x/${name}`, 'off'])),
    },
  },
  { ...compat.configs['flat/recommended'], files: ['app/js/**/*.js'] },
];
