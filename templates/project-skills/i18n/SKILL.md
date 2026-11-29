---
name: i18n
description: Internationalization patterns for API and App. Translation functions, key naming, locale bonds, error key forwarding.
---

# Internationalization (i18n)

## App-Side (React)

```tsx
import { useTranslation } from '@molecule/app-react'

const { t } = useTranslation()
t('todos.title', undefined, { defaultValue: 'My Todos' })
t('todos.welcome', { name }, { defaultValue: 'Welcome, {{name}}' })
```

- Always pass `defaultValue` and use **double braces `{{var}}`** (never single `{var}`, which renders literally).
- Add new keys to `app/src/locales/<code>/ui.ts` (for every offered locale — `en` by default; `satisfies UiTranslations` checks parity across offered locales). `app/src/locales/types.ts` needs no edits.
- Add another language with `npx mlcl locale add fr`.

## API-Side

```typescript
import { t } from '@molecule/api-i18n'

const key = 'todo.error.notFound'
res
  .status(404)
  .json({ error: t(key, undefined, { defaultValue: 'Todo not found.' }), errorKey: key })
```

For emails/notifications, pass `{ locale: user.locale || 'en' }`. Companion `@molecule/*-locales-*` bonds are auto-wired in `src/bonds/`.
