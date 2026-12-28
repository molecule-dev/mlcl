import { configDefaults, defineConfig } from 'vitest/config'
import { parseCLI } from 'vitest/node'

const { filter } = parseCLI(['vitest', ...process.argv.slice(2)])

export default defineConfig({
  test: {
    // Exclude compiled dist/ output, scratch probes, and Playwright e2e/ specs so unit runs stay fast and isolated.
    exclude: [...configDefaults.exclude, '**/dist/**', '**/e2e/**', '**/.mol-scratch/**'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    passWithNoTests: filter.length === 0,
  },
})
