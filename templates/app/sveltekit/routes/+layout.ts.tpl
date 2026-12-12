// Server-side rendering is enabled across the application via @sveltejs/adapter-node.
// Client-side session restoration runs after hydration in +layout.svelte so SSR never
// leaks auth state between requests and hydration matches the server-rendered DOM.
export const ssr = true
