---
import '../index.css'
import '../theme.css'

import { APP_DESCRIPTION, APP_NAME, BRAND_COLOR } from '../branding.js'

interface Props {
  title?: string
}

const { title } = Astro.props
const pageTitle = title ? `${title} | ${APP_NAME}` : APP_NAME
---

<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content={BRAND_COLOR} />
    <meta name="description" content={APP_DESCRIPTION} />
    <meta name="apple-mobile-web-app-title" content={APP_NAME} />
    <meta property="og:title" content={pageTitle} />
    <meta property="og:description" content={APP_DESCRIPTION} />
    <meta property="og:image" content="/og-image.svg" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content={pageTitle} />
    <meta name="twitter:description" content={APP_DESCRIPTION} />
    <meta name="twitter:image" content="/og-image.svg" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="apple-touch-icon" href="/icons/icon-192.svg" />
    <title>{pageTitle}</title>
  </head>
  <body>
    <slot />
  </body>
</html>
