---
name: security
description: Security rules for user-supplied content. Read before rendering user-authored HTML or rich text, storing a *_html field, or using dangerouslySetInnerHTML.
---

# Security

## User-Supplied HTML & Markdown (Stored XSS Prevention)

Prefer plain text, escaped `{value}`, or safe Markdown rendering (`<MarkdownContent markdown={body} />` from `'../bonds/index.js'` or `<ReactMarkdown remarkPlugins={[remarkGfm]}>` without `rehype-raw`) so you never need `dangerouslySetInnerHTML`. Whenever an app stores or renders raw user-authored HTML (`*_html`, rich text), enforce BOTH layers below (a Zod `.max()` cap or `{ sanitize: true }` alone is NOT sufficient for raw HTML sinks; pin `dompurify` `>= 3.5.1`):

### 1. Sanitize on persist (`@molecule/api-utilities-validation`)

Use the parser-backed allowlist `sanitizeHtml(html, policy?)` from `@molecule/api-utilities-validation` (`'rich-text'` default, `'signature'`, `'plain'`, or custom policy). Never hand-write a regular-expression HTML sanitizer. Call `sanitizeHtml(...)` in both create and update handlers before writing:

```typescript
import { sanitizeHtml } from '@molecule/api-utilities-validation'

// create
body_html: sanitizeHtml(parsed.data.body_html ?? '')

// update
if (typeof updates.body_html === 'string') updates.body_html = sanitizeHtml(updates.body_html)

// signature subset
signature_html: sanitizeHtml(parsed.data.signature_html ?? '', 'signature')
```

### 2. Render only through `SafeHtml` (`app/src/components/SafeHtml.tsx`)

The ONLY permitted `dangerouslySetInnerHTML` sink in the app:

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

**Optional backstop:** a strict `Content-Security-Policy` response header (`default-src 'self'; script-src 'self'`) adds defense in depth; it never replaces the two layers above.
