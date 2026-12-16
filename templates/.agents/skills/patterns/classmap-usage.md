---
id: classmap-usage
intent: styling
title: ClassMap styling pattern (molecule-correct)
hooks: [getClassMap]
---

# ClassMap — molecule's swappable styling layer

**Why:** molecule packages MUST NOT contain raw Tailwind class strings outside the `@molecule/app-ui-tailwind` bond. Every flagship app consumes `getClassMap()` and the ClassMap bond provides the concrete class strings.

```tsx
import { getClassMap } from '@molecule/app-ui'

export function PostCard({ post }: { post: Post }) {
  const cm = getClassMap()
  return (
    <article data-mol-id="post-card" className={cm.card({ variant: 'elevated' })}>
      <h3 className={cm.textSize('lg')}>{post.title}</h3>
      <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>{post.excerpt}</p>
    </article>
  )
}
```

**Typical methods you'll reach for:**

- `cm.button({ variant, color, size })`, `cm.input({ error, size, align, hasLabel })`, `cm.select({ error, size, align, hasLabel })`, `cm.textarea({ error, size, align, hasLabel })`, `cm.card({ variant })`
- Form controls (`Input`, `Select`, `Textarea`) share the same heights, font sizes, line heights, and left alignment (`align: 'left'`) by default, and render labels at the top-left inside the field (`labelPosition="inside"`, clickable/focusable across the entire field; opt into above-field labels with `labelPosition="outside"`). Prefer `<Input label={...} />` / `<Select label={...} />` / `<Textarea label={...} />` over manual `<label>` + raw elements; when using raw elements directly, wrap `<input className={cm.input({ hasLabel: true })} />` + `<label className={cm.fieldLabelInside()} htmlFor={id}>` inside `<div className={cm.inputInner}>`.
- `cm.flex({ direction, align, justify, gap })`, `cm.grid({ cols, gap })`
- `cm.sp('p', 4)` — spacing, `cm.stack(4)` — vertical space between children
- `cm.textSize('base' | 'lg' | 'xl')`, `cm.fontWeight('semibold')`
- `cm.textMuted`, `cm.textPrimary`, `cm.roundedFull`, `cm.borderB`

**Migration from raw Tailwind:**

- `className="flex items-center p-4"` → `className={cm.flex({ align: 'center' })} ...` plus `cm.sp('p', 4)`
- `className="text-lg font-bold"` → `className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}`
- For cases ClassMap can't express (specific hex border, complex gradients), inline `style={{ ... }}` is OK.

**Anti-patterns:**

- Raw `"flex p-4 text-sm"` in a component couples it to Tailwind — prefer the `cm.*` method, and pass a class ClassMap has no method for through `cm.cn(...)`.
- Don't call `getClassMap()` at module scope — always inside the component body.
