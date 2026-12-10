// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

module.exports = defineConfig([
  expoConfig,
  // 서식(따옴표, 줄바꿈)은 Prettier가 맡고, ESLint는 코드 문제만 본다.
  prettierConfig,
  {
    ignores: ['dist/*'],
  },
]);
