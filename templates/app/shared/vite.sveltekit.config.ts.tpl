/// <reference types="vitest/config" />
import process from 'node:process'

import adapter from '@sveltejs/adapter-node'
import { sveltekit } from '@sveltejs/kit/vite'
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte'
{{TAILWIND_IMPORT}}import { defineConfig } from 'vite'

const apiOrigin = (
  process.env.API_ORIGIN || `http://127.0.0.1:${process.env.API_PORT || '4000'}`
).replace(/\/+$/, '')

export default defineConfig(({ mode }) => ({
  plugins: [
    sveltekit({
      adapter: adapter({ out: 'build' }),
      paths: { relative: false },
      preprocess: vitePreprocess(),
    }){{TAILWIND_PLUGIN}},
  ],
  resolve: {
    conditions: mode === 'test' ? ['browser'] : undefined,
    dedupe: ['svelte'],
  },
  ssr: {
    noExternal: [/^@molecule\//],
  },
  server: {
    proxy: {
      '/api': { target: apiOrigin, changeOrigin: true },
      '/health': { target: apiOrigin, changeOrigin: true },
      '/socket.io': { target: apiOrigin, changeOrigin: true, ws: true },
    },
  },
  preview: {
    proxy: {
      '/api': { target: apiOrigin, changeOrigin: true },
      '/health': { target: apiOrigin, changeOrigin: true },
      '/socket.io': { target: apiOrigin, changeOrigin: true, ws: true },
    },
  },
  test: {
    environment: 'node',
    passWithNoTests: true,
    exclude: ['**/node_modules/**', '**/dist/**', '**/build/**', '**/.svelte-kit/**', '**/e2e/**'],
    server: { deps: { inline: [/[\\/]node_modules[\\/]@molecule[\\/]/] } },
  },
}))
