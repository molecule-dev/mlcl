// index.html loads this entry. Add app startup code and stylesheet imports in main.tsx.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from '@molecule/app-routing-react-router'
import { App, AppRoot, routes } from './App.js'
{{#feature auth}}
import { RouteAccess } from './components/AuthGuard.js'
{{/feature}}
import { AppLayout } from './components/AppLayout.js'
import { initializeApp } from './main.js'

initializeApp()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
{{#feature auth}}
    <BrowserRouter>
      <AppRoot>
        {/* Shell and access are independent: public pages keep navigation too. */}
        <AppLayout routes={routes}>
          <RouteAccess routes={routes}>
            <App />
          </RouteAccess>
        </AppLayout>
      </AppRoot>
    </BrowserRouter>
{{/feature}}
{{^feature auth}}
    <BrowserRouter signInPath={false}>
      <AppRoot>
        <AppLayout routes={routes}>
          <App />
        </AppLayout>
      </AppRoot>
    </BrowserRouter>
{{/feature}}
  </StrictMode>,
)
