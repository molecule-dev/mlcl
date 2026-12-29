/**
 * Declare colours this app adds to its stylesheet (`--color-accent`), font families it loads
 * (`AppFonts`), or bespoke `@utility` styles (`AppStyles`) so typed ClassMap calls
 * (`cm.bgColor('accent')`, `cm.fontFamily('Inter')`, `cm.appStyle('prose')`) compile and are
 * picked up by the build.
 *
 * Keep `export {}` at the bottom so `declare module '@molecule/app-ui'` augments the package
 * instead of replacing its exports.
 *
 * Example:
 * ```ts
 * declare module '@molecule/app-ui' {
 *   interface AppColors {
 *     accent: true
 *   }
 * }
 * ```
 */
export {}
