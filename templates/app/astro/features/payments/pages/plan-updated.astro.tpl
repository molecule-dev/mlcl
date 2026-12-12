---
import { PlanUpdatedIsland } from '../components/PlanUpdatedPage.js'
import Layout from '../layouts/Layout.astro'

const initialPath = `${Astro.url.pathname}${Astro.url.search}`
---

<Layout>
  <PlanUpdatedIsland client:load initialPath={initialPath} />
</Layout>
