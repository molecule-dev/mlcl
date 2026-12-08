/**
 * The styles this app's stylesheet or plugins provide, for the class map's `appStyle`
 * (`cm.appStyle('hide-summary-marker')`). The type checker takes a style once it is declared here.
 */
export {}

declare module '@molecule/app-ui' {
  interface AppStyles {
    'hide-summary-marker': true
  }
}
