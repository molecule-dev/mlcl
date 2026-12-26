import { NotFoundView } from '../components/NotFoundView.js'

/**
 * Shown for any route the site does not have. It is not prerendered (a static
 * host serves its own 404 page); it renders when the SPA navigates to an
 * unknown path.
 */
export function NotFound() {
  return <NotFoundView />
}
