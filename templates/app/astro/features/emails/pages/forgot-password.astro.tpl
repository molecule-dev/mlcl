---
import { ForgotPasswordIsland } from '../components/ForgotPasswordPage.js'
import Layout from '../layouts/Layout.astro'

const initialPath = `${Astro.url.pathname}${Astro.url.search}`
---

<Layout>
  <ForgotPasswordIsland client:load initialPath={initialPath} />
</Layout>
