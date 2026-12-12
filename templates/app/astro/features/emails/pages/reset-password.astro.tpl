---
import { ResetPasswordIsland } from '../components/ResetPasswordPage.js'
import Layout from '../layouts/Layout.astro'

const initialPath = `${Astro.url.pathname}${Astro.url.search}`
---

<Layout>
  <ResetPasswordIsland client:load initialPath={initialPath} />
</Layout>
