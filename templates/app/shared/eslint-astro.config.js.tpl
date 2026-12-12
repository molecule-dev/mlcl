import astro from 'eslint-plugin-astro'

import { moleculeEslintConfig } from '@molecule/eslint-config'

// BEGIN GENERATED RESOURCE CLIENTS
// prettier-ignore
const generatedResourceClients = []
// END GENERATED RESOURCE CLIENTS

export default [
  ...(await moleculeEslintConfig(import.meta.url, { generatedResourceClients })),
  ...astro.configs.recommended,
  {
    files: ['**/*.astro'],
    rules: {
      'no-undef': 'off',
      '@typescript-eslint/explicit-function-return-type': 'off',
    },
  },
  { ignores: ['.astro/'] },
]
