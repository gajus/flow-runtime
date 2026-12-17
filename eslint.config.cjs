const js = require('@eslint/js');
const parser = require('@babel/eslint-parser');

module.exports = [
  {ignores: ['**/lib/**', '**/dist/**', '**/build/**', '**/flow-builtins/**', '**/flow-typed/**']},
  {
    files: ['packages/*/src/**/*.js', 'packages/*/example/**/*.js', 'packages/flow-runtime-loader/**/*.js', 'scripts/**/*.cjs', 'test/**/*.cjs', 'test/flow/**/*.js'],
    languageOptions: {
      parser,
      parserOptions: {
        requireConfigFile: false,
        babelOptions: {
          babelrc: false,
          configFile: false,
          parserOpts: {plugins: ['flow', 'jsx', 'decorators-legacy']}
        }
      }
    },
    rules: {
      ...js.configs.recommended.rules,
      // Flow declarations and type-only bindings are not JavaScript references.
      'no-undef': 'off',
      'no-unused-vars': 'off',
      'no-redeclare': 'off',
      'no-empty': ['error', {allowEmptyCatch: true}],
      'semi': 'error'
    }
  }
];
