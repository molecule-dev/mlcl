/**
 * The font families this app uses that the theme does not provide, for the class map's
 * `fontFamily` (a value in quotes: `cm.fontFamily('data')`). The type
 * checker takes a family once it is declared here.
 */
export {}

declare module '@molecule/app-ui' {
  interface AppFonts {
    data: true
  }
}
