import { moleculeEslintConfig } from '@molecule/eslint-config'

// BEGIN GENERATED RESOURCE CLIENTS
// prettier-ignore
const generatedResourceClients = []
// END GENERATED RESOURCE CLIENTS

export default [
  ...(await moleculeEslintConfig(import.meta.url, { generatedResourceClients })),
  { ignores: ['.mol-scratch/**', '**/.mol-scratch/**'] },
]
