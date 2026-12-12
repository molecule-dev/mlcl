---
import { LoginIsland } from '../components/LoginPage.js'
import Layout from '../layouts/Layout.astro'

const initialPath = `${Astro.url.pathname}${Astro.url.search}`
---

<Layout>
  <LoginIsland client:load initialPath={initialPath} />
</Layout>
