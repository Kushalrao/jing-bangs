// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'android/*', 'ios/*'],
  },
  {
    // The React Compiler's readiness rules. The compiler is not turned on for this app, and these rules read
    // Reanimated's shared values (`value.value = ...`), the latest-value ref pattern and clocks read at mount as
    // errors. They are kept as warnings so they stay in view if the compiler is ever turned on.
    rules: {
      'react-hooks/immutability': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/use-memo': 'warn',
    },
  },
]);
