---
import { AboutIsland } from '../components/AboutPage.js'
import Layout from '../layouts/Layout.astro'

const initialPath = `${Astro.url.pathname}${Astro.url.search}`
---

<Layout>
  <AboutIsland client:load initialPath={initialPath} />
</Layout>
