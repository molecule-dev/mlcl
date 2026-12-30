:root {
  --bg: #ffffff;
  --surface: #f7f8fa;
  --text: #181a1f;
  --muted: #5a6270;
  --border: #e2e5ec;
  --accent: #1d4ed8;
  --code-bg: #f1f3f7;
  --max-w: 46rem;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) {
    --bg: #0f1115;
    --surface: #171a21;
    --text: #eceff4;
    --muted: #9aa3b2;
    --border: #272c37;
    --accent: #60a5fa;
    --code-bg: #1c2029;
  }
}

:root[data-theme='dark'] {
  --bg: #0f1115;
  --surface: #171a21;
  --text: #eceff4;
  --muted: #9aa3b2;
  --border: #272c37;
  --accent: #60a5fa;
  --code-bg: #1c2029;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family:
    system-ui,
    -apple-system,
    BlinkMacSystemFont,
    'Segoe UI',
    Roboto,
    sans-serif;
  line-height: 1.65;
  -webkit-font-smoothing: antialiased;
}

a {
  color: var(--accent);
  text-decoration: none;
}

a:hover,
a:focus-visible {
  text-decoration: underline;
}

.skip-link {
  position: absolute;
  left: -9999px;
}

.skip-link:focus {
  position: static;
  display: inline-block;
  padding: 0.5rem 1rem;
  background: var(--accent);
  color: #fff;
}

.container {
  max-width: var(--max-w);
  margin: 0 auto;
  padding: 0 1.25rem;
}

.site-header {
  border-bottom: 1px solid var(--border);
  padding: 1rem 0;
}

.header-inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.site-brand {
  font-weight: 700;
  font-size: 1.125rem;
  color: var(--text);
}

.site-nav {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.site-nav a[aria-current='page'] {
  font-weight: 600;
  text-decoration: underline;
}

.theme-toggle {
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  border-radius: 0.375rem;
  padding: 0.25rem 0.6rem;
  font: inherit;
  font-size: 0.875rem;
  cursor: pointer;
}

.main-content {
  padding-top: 2rem;
  padding-bottom: 3rem;
  min-height: 70vh;
}

.page-intro h1,
.prose h1 {
  margin-top: 0;
  line-height: 1.2;
}

.post-list {
  display: flex;
  flex-direction: column;
  gap: 1.75rem;
  margin-top: 1.5rem;
}

.post-card {
  padding-bottom: 1.5rem;
  border-bottom: 1px solid var(--border);
}

.post-card-title {
  margin: 0 0 0.25rem;
  font-size: 1.35rem;
}

.post-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin: 0.25rem 0 0.75rem;
  color: var(--muted);
  font-size: 0.875rem;
}

.post-excerpt {
  margin: 0 0 0.75rem;
}

.tag-list,
.tag-index {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  list-style: none;
  padding: 0;
  margin: 0;
}

.tag-pill {
  display: inline-block;
  padding: 0.15rem 0.55rem;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  font-size: 0.8rem;
}

.toc {
  margin: 1.5rem 0;
  padding: 1rem 1.25rem;
  border: 1px solid var(--border);
  border-radius: 0.5rem;
  background: var(--surface);
}

.toc ul {
  margin: 0.5rem 0 0;
  padding-left: 1.25rem;
}

.prose pre {
  padding: 1rem;
  overflow-x: auto;
  border-radius: 0.5rem;
  background: var(--code-bg);
}

.prose code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.9em;
}

.prose :not(pre) > code {
  padding: 0.1rem 0.35rem;
  border-radius: 0.25rem;
  background: var(--code-bg);
}

.prose blockquote {
  margin: 1.25rem 0;
  padding-left: 1rem;
  border-left: 3px solid var(--border);
  color: var(--muted);
}

.pagination,
.post-pager {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  margin-top: 2rem;
  padding-top: 1rem;
  border-top: 1px solid var(--border);
}

.site-footer {
  border-top: 1px solid var(--border);
  padding: 1.5rem 0;
  color: var(--muted);
  font-size: 0.875rem;
}

.footer-inner {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
}

.footer-links {
  display: flex;
  gap: 1rem;
}
