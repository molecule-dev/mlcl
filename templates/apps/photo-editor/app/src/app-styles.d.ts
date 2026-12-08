/**
 * The styles this app's stylesheet or plugins provide, for the class map's `appStyle`
 * (`cm.appStyle('photo-dot-grid-16')`). The type checker takes a style once it is declared here.
 */
export {}

declare module '@molecule/app-ui' {
  interface AppStyles {
    'photo-dot-grid-16': true
    'photo-dot-grid-14': true
    'photo-dot-grid-18': true
  }
}
