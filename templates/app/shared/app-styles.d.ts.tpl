/**
 * Register every flat `@utility` style added to `src/index.css` (or plugin style such as `prose`)
 * inside `interface AppStyles` here BEFORE calling `cm.appStyle('...')` in components.
 * TypeScript checks `cm.appStyle(name)` against `keyof AppStyles` and fails with TS2345 on any
 * unregistered key.
 *
 * Rules:
 * - Keep `@utility` blocks in `src/index.css` flat (direct declarations only, never nested
 *   `.class`, `[data-...]`, or `#id` selectors).
 * - Keep `export {}` at the bottom so `declare module '@molecule/app-ui'` augments the module
 *   instead of replacing its exports.
 * - Never pass custom utility names as raw `className="..."` strings; consume every registered
 *   name through `getClassMap().appStyle('...')`.
 *
 * 1. Define a flat `@utility` in `src/index.css`:
 * ```css
 * @utility hero-glow {
 *   background-image: radial-gradient(circle at 30% 20%, rgba(255, 255, 255, 0.12), transparent 60%);
 * }
 * ```
 *
 * 2. Register every utility name here (`src/app-styles.d.ts`):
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
