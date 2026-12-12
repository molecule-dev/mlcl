---
import { HomeIsland } from '../components/HomePage.js'
import Layout from '../layouts/Layout.astro'

const initialPath = `${Astro.url.pathname}${Astro.url.search}`
---

<Layout>
  <HomeIsland client:load initialPath={initialPath} />
</Layout>
