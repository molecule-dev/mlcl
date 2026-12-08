/**
 * The styles this app's stylesheet or plugins provide, for the class map's `appStyle`
 * (`cm.appStyle('editor-dot-grid-20')`). The type checker takes a style once it is declared here.
 */
export {}

declare module '@molecule/app-ui' {
  interface AppStyles {
    'editor-dot-grid-20': true
    'editor-dot-grid-24': true
  }
}
