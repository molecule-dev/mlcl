/**
 * Declare flat `@utility` styles this app adds to `src/index.css` (or plugin styles like `prose`)
 * so typed ClassMap calls (`cm.appStyle('hero-glow')`) compile and are picked up by the build.
 *
 * `@utility` blocks in `src/index.css` must stay flat (direct declarations, never nested `.class`,
 * `[data-...]`, or `#id` selectors). Keep `export {}` at the bottom so `declare module` augments
 * `@molecule/app-ui` instead of replacing its exports.
 *
 * Example:
 * ```ts
 * declare module '@molecule/app-ui' {
 *   interface AppStyles {
 *     prose: true
 *     'hero-glow': true
 *   }
 * }
 * ```
 */
export {}
