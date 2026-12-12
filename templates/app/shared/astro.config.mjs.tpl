import node from '@astrojs/node'
import react from '@astrojs/react'
{{TAILWIND_IMPORT}}import { defineConfig } from 'astro/config'

const apiOrigin = (
  process.env.API_ORIGIN || `http://127.0.0.1:${process.env.API_PORT || '4000'}`
).replace(/\/+$/, '')

export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  integrations: [react()],
  vite: {
{{VITE_PLUGINS}}    server: {
      proxy: {
        '/api': { target: apiOrigin, changeOrigin: true },
        '/health': { target: apiOrigin, changeOrigin: true },
        '/socket.io': { target: apiOrigin, changeOrigin: true, ws: true },
      },
    },
  },
})
