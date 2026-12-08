/**
 * The font families this app uses that the theme does not provide, for the class map's
 * `fontFamily` (a value in quotes: `cm.fontFamily('Manrope')`). The type
 * checker takes a family once it is declared here.
 */
export {}

declare module '@molecule/app-ui' {
  interface AppFonts {
    Manrope: true
    Inter: true
  }
}
