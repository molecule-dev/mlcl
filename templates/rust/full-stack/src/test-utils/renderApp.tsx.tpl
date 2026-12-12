import { act, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'

export interface MountedApp {
  container: HTMLDivElement
  unmount: () => Promise<void>
}

export async function mountApp(element: ReactElement): Promise<MountedApp> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(element)
  })
  return {
    container,
    async unmount(): Promise<void> {
      await act(async () => {
        root.unmount()
      })
      container.remove()
    },
  }
}
