---
import { SettingsIsland } from '../components/SettingsPage.js'
import Layout from '../layouts/Layout.astro'

const initialPath = `${Astro.url.pathname}${Astro.url.search}`
---

<Layout>
  <SettingsIsland client:load initialPath={initialPath} />
</Layout>
