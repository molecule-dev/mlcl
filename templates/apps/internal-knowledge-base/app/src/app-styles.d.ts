/**
 * The styles this app's stylesheet or plugins provide, for the class map's `appStyle`
 * (`cm.appStyle('prose')`). The type checker takes a style once it is declared here.
 */
export {}

declare module '@molecule/app-ui' {
  interface AppStyles {
    prose: true
    'prose-lg': true
    'prose-headings-text-on-surface': true
    'prose-headings-font-extrabold': true
    'prose-headings-tracking-tight': true
    'prose-h2-mt-10': true
    'prose-h2-mb-4': true
    'prose-h2-text-2xl': true
    'prose-p-leading-175': true
    'prose-p-text-on-surface': true
    'prose-li-text-on-surface': true
    'prose-strong-text-on-surface': true
    'prose-em-text-on-surface-variant': true
    'prose-a-text-primary': true
  }
}
