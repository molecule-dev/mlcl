---
import { NotFoundIsland } from '../components/NotFoundPage.js'
import Layout from '../layouts/Layout.astro'

const initialPath = `${Astro.url.pathname}${Astro.url.search}`
---

<Layout>
  <NotFoundIsland client:load initialPath={initialPath} />
</Layout>
