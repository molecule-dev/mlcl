---
name: template-styling
description: Rules for styling in molecule app templates. UIClassMap system, zero raw Tailwind, framework-specific idioms for React/Vue/Svelte/Solid/Angular/React Native.
---

# Template Styling Rules

Templates MUST use the `UIClassMap` system. Never write raw Tailwind (or other styling-library) class names — `molecule-local/no-raw-class-names` rejects them in every app and package workspace.

Templates live in `templates/app/{framework}/` and `templates/apps/{slug}/`.

## Framework Idioms

Each `@molecule/app-ui-{framework}` package wraps `getClassMap()` in idiomatic components and helpers. Read the package's `README.md` or `src/index.ts` for available exports:

```
molecule/packages/app/frameworks/{framework}-ui/
```

The `UIClassMap` interface and all typed style primitives (`cm.sp()`, `cm.bgColor()`, `cm.cornerRadius()`, `cm.when(...)`, `cm.enter()`, `cm.hideScrollbar`, `cm.appStyle()`, etc.) are defined in `@molecule/app-ui` (`src/types.ts` and `src/primitives.ts`).

Inline `style` attributes are fine for values only known at runtime (such as a dynamic pixel width or coordinates). For bespoke CSS effects no primitive expresses (multi-layer radial gradients, custom masks, plugin styles like `prose`), define a `@utility` rule in `src/index.css`, declare its name in `src/app-styles.d.ts` (`interface AppStyles`), and call `cm.appStyle('name')`.

## Import Rules

```typescript
// WRONG - references styling library
import { Button } from '@molecule/app-ui-tailwind-react'

// RIGHT - styling-library agnostic
import { Button } from '@molecule/app-ui-react'
```

The `@molecule/app-ui-{framework}` packages use `getClassMap()` internally. The only Tailwind-specific bonds are `@molecule/app-ui-tailwind` (web) and `@molecule/app-ui-nativewind` (React Native), wired at startup in `bonds/index.ts`.

## i18n in Templates

All user-visible text in templates must use i18n. Never hardcode English strings — use `t('key')` or `useTranslation()`. This includes:

- Button labels, headings, form placeholders
- `aria-label` attributes
- Loading/saving indicators
- Modal titles
- Error messages

See `/app-patterns` skill for the full i18n framework reference.

## Build-Time Scanning & Class Merging

- **Never build class names via string interpolation** (e.g. `` `gap-${n}` ``). Call typed ClassMap methods (`cm.gap(n)`, `cm.textColor(tone)`).
- **Build-time class discovery**: `@molecule/app-vite-config-default` inspects every `cm.*` call in app source via `classesUsedIn` and hands Tailwind the exact emitted classes — manual `@source inline(...)` lists are unnecessary. Pass literal values or finite unions/enums to `cm.*`; open-ended runtime numbers (`cm.h(dynamicPx)`) are rejected at build time because no stylesheet can enumerate them — use inline `style` for those.
- **Merging conflicting utilities**: with `@molecule/app-styling-tailwind` bonded, `cm.cn(...)` runs `tailwind-merge` so later utilities override earlier conflicting ones cleanly. Compound `cm.sp({ pr: 2 })` returns a `Record<string, string>` style object when you need inline-style precedence.
- **Module-scope safety**: never call `getClassMap()` at module load (before `bootstrapApp()` bonds the ClassMap). In module-level lookup objects or arrays, use getters (`get tone() { return getClassMap().bgColor('primary') }`) or functions (`() => getClassMap().h(4)`).
