/**
 * Declare flat `@utility` styles this app adds to `src/index.css` (or plugin styles like `prose`)
 * so typed ClassMap calls (`cm.appStyle('hero-glow')`) compile and are picked up by the build.
 *
 * `@utility` blocks in `src/index.css` must stay flat (direct declarations, never nested `.class`,
 * `[data-...]`, or `#id` selectors). Keep `export {}` at the bottom so `declare module` augments
 * `@molecule/app-ui` instead of replacing its exports. Never pass custom utility names as raw
 * `className="..."` strings; consume them through `getClassMap().appStyle(...)`.
 *
 * 1. Define a flat `@utility` in `src/index.css`:
 * ```css
 * @utility hero-glow {
 *   background-image: radial-gradient(circle at 30% 20%, rgba(255, 255, 255, 0.12), transparent 60%);
 * }
 * ```
 *
 * 2. Register the utility name here (`src/app-styles.d.ts`):
 * ```ts
 * declare module '@molecule/app-ui' {
 *   interface AppStyles {
 *     prose: true
 *     'hero-glow': true
 *   }
 * }
 * ```
 *
 * 3. Apply it via `cm.appStyle(...)` in components:
 * ```ts
 * import { getClassMap } from '@molecule/app-ui'
 * const cm = getClassMap()
 * const panelClass = cm.cn(cm.surface, cm.appStyle('hero-glow'))
 * ```
 */
export {}
