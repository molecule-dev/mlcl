/**
 * Declare bespoke `@utility` styles this app adds to `src/index.css` (or plugin styles like
 * `prose`) so typed ClassMap calls (`cm.appStyle('prose')`) compile and are picked up by the build.
 *
 * Keep `export {}` at the bottom so `declare module '@molecule/app-ui'` augments the package
 * instead of replacing its exports.
 *
 * Example:
 * ```ts
 * declare module '@molecule/app-ui' {
 *   interface AppStyles {
 *     prose: true
 *   }
 * }
 * ```
 */
export {}
