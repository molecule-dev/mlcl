<script lang="ts">
  import { type Component, untrack } from 'svelte'

  import { type MoleculeConfig, setMoleculeContext } from '@molecule/app-svelte'

  let {
    config,
    component,
    props = {},
  }: {
    config: MoleculeConfig
    component: Component
    props?: Record<string, unknown>
  } = $props()

  const view = $derived({ component })

  setMoleculeContext(untrack(() => config))
</script>

<view.component {...props} />
