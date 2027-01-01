/**
 * Register every custom font family added to `src/index.css` or loaded in `index.html`
 * inside `interface AppFonts` here BEFORE calling `cm.fontFamily('...')` in components.
 * TypeScript checks `cm.fontFamily(name)` against `keyof AppFonts` and fails with TS2345 on any
 * unregistered family.
 *
 * Keep `export {}` at the bottom so `declare module '@molecule/app-ui'` augments the module
 * instead of replacing its exports.
 *
 * Example:
 * ```ts
 * declare module '@molecule/app-ui' {
 *   interface AppFonts {
 *     Inter: true
 *     Newsreader: true
 *   }
 * }
 * ```
 */
export {}
