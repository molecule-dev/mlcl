{{TAILWIND_IMPORT}}import { defineNuxtConfig } from 'nuxt/config'

export default defineNuxtConfig({
  compatibilityDate: '2026-01-01',
  devtools: { enabled: false },
  telemetry: false,
  srcDir: 'src/',
  serverDir: 'src/server',
  css: ['~/index.css', '~/theme.css'],
  components: [
    {
      path: '~/components',
      ignore: ['**/*.test.*', '**/*.spec.*', '**/__tests__/**'],
    },
  ],
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      title: '{{PROJECT_NAME}}',
      meta: [
        { name: 'description', content: '{{APP_DESCRIPTION}}' },
        { name: 'theme-color', content: '{{BRAND_COLOR}}' },
        { name: 'apple-mobile-web-app-title', content: '{{PROJECT_NAME}}' },
        { property: 'og:title', content: '{{PROJECT_NAME}}' },
        { property: 'og:description', content: '{{APP_DESCRIPTION}}' },
        { property: 'og:image', content: '/og-image.svg' },
        { name: 'twitter:title', content: '{{PROJECT_NAME}}' },
        { name: 'twitter:description', content: '{{APP_DESCRIPTION}}' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'apple-touch-icon', href: '/icons/icon-192.svg' },
      ],
    },
  },
  vite: {
    envPrefix: ['VITE_', 'NUXT_PUBLIC_'],
{{VITE_PLUGINS}}  },
})
