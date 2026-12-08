/**
 * The styles this app's stylesheet or plugins provide, for the class map's `appStyle`
 * (`cm.appStyle('share-stage-glow')`). The type checker takes a style once it is declared here.
 */
export {}

declare module '@molecule/app-ui' {
  interface AppStyles {
    'share-stage-glow': true
    'record-stage-glow': true
    'detail-stage-glow': true
  }
}
