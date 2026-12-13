---
name: security
description: Security must-dos when handling user-supplied content. READ THIS before rendering any user-authored HTML / rich text, before storing a *_html field, or whenever you reach for dangerouslySetInnerHTML.
---

# Security

## User-Supplied HTML & Markdown (Stored XSS Prevention)

Prefer rendering plain text, escaped `{value}`, or safe React Markdown elements (`<MarkdownContent markdown={body} />` imported from `'../bonds/index.js'` or `<ReactMarkdown remarkPlugins={[remarkGfm]}>` without `rehype-raw`) so you never need `dangerouslySetInnerHTML`. Whenever an app must store or render raw user-authored HTML (`*_html`, rich text), enforce BOTH layers below (a Zod `.max()` cap or `{ sanitize: true }` alone is NOT sufficient for raw HTML sinks; always pin `dompurify` `>= 3.5.1`):

### 1. Sanitize on persist (`@molecule/api-utilities-validation`)

Use the parser-backed allowlist `sanitizeHtml(html, policy?)` from `@molecule/api-utilities-validation` (backed by `parse5`, supporting `'rich-text'` default, `'signature'`, `'plain'`, or a custom policy) — never hand-write a regular-expression HTML sanitizer. Call `sanitizeHtml(...)` in both the create and the update handler, before the write:

```typescript
import { sanitizeHtml } from '@molecule/api-utilities-validation'

// create: sanitize the field as it is written
body_html: sanitizeHtml(parsed.data.body_html ?? '')

// update: sanitize whenever the patch carries the field
if (typeof updates.body_html === 'string') updates.body_html = sanitizeHtml(updates.body_html)

// compact signature subset
signature_html: sanitizeHtml(parsed.data.signature_html ?? '', 'signature')
```

### 2. Render only through `SafeHtml` (`app/src/components/SafeHtml.tsx`)

The ONLY permitted `dangerouslySetInnerHTML` sink in the app (uses `dompurify`):

```tsx
import DOMPurify from 'dompurify'
import { type CSSProperties, type ElementType, useMemo } from 'react'

export function SafeHtml({
  html,
  as: Tag = 'div',
  className,
  style,
}: {
  html: string
  as?: ElementType
  className?: string
  style?: CSSProperties
}) {
  const clean = useMemo(
    () => (typeof window === 'undefined' ? '' : DOMPurify.sanitize(html ?? '')),
    [html],
  )
  return <Tag className={className} style={style} dangerouslySetInnerHTML={{ __html: clean }} />
}
```

**Backstop, optional:** a strict `Content-Security-Policy` response header from the API (e.g. `default-src 'self'; script-src 'self'`) blocks inline scripts and event handlers even if a sink is missed. It adds to the two layers above; it never replaces them.
