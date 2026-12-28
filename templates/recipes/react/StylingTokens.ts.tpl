// @requires @molecule/app-ui 1.25.0
/**
 * Styling and override token ownership for this app:
 *
 * 1. `src/index.css` loads Tailwind, `@layer molecule-reset`, and
 *    `@import './supplied-styles/entry.css'`. Put supplied external CSS in
 *    `src/supplied-styles/entry.css` beside its relative assets.
 * 2. `src/theme.css` owns CSS custom property overrides ONLY (`:root` and
 *    `[data-mol-mode='dark']`: `--color-background`, `--color-surface`,
 *    `--color-muted`, `--color-foreground`, `--color-primary`, `--color-border`,
 *    `--color-error`) so Login, Signup, Header, and domain pages share one theme.
 * 3. Components style via `getClassMap()` called inside the component body (or
 *    via helper functions like {@link surfaceCardClass}, never bare module-scope
 *    `getClassMap()`). Never write raw Tailwind utility class strings; declare
 *    custom tokens in `src/app-colors.d.ts`, `src/app-fonts.d.ts`, or
 *    `src/app-styles.d.ts`.
 */
import { getClassMap } from '@molecule/app-ui'

/** Reusable surface card class built from typed ClassMap tokens. */
export function surfaceCardClass(): string {
  const cm = getClassMap()
  return cm.cn(cm.surface, cm.borderAll, cm.cornerRadius('lg'), cm.sp('p', 4))
}
