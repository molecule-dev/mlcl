---
import { SignupIsland } from '../components/SignupPage.js'
import Layout from '../layouts/Layout.astro'

const initialPath = `${Astro.url.pathname}${Astro.url.search}`
---

<Layout>
  <SignupIsland client:load initialPath={initialPath} />
</Layout>
