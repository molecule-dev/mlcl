---
name: styling
description: Styling with the ClassMap system. Valid values for spacing, text, flex, surfaces. Component examples. No raw Tailwind.
---

# Styling with ClassMap

Call `const cm = getClassMap()` from `@molecule/app-ui` **inside the component body** (never at module scope — throws before `setupProviders()` runs). Import UI primitives (`Button`, `Input`, `Select`, `Textarea`, `Card`, `Badge`, `Modal`, `Alert`, `Spinner`) from `@molecule/app-ui-react`.

## Quick Reference (Exact Valid Arguments)

- **Combine classes**: `cm.cn(...)` — concatenates strings (NOT tailwind-merge; use inline `style={{ ...cm.sp({ pr: 2 }) }}` for conflicting spacing overrides).
- **Escape hatch**: for utilities without a ClassMap method (`max-w-*`, `min-w-*`, `grid`, `grid-cols-*`, `gap-4`, `rounded-md`, `rounded-lg`, `overflow-*`), pass the raw class string inside `cm.cn(...)`.
- **Spacing — `cm.sp(side, value)`**:
  - **Valid sides ONLY**: `'p' | 'px' | 'py' | 'pt' | 'pr' | 'pb' | 'pl' | 'm' | 'mx' | 'my' | 'mt' | 'mr' | 'mb' | 'ml'` (**NO `'gap'`!** Use `cm.flex({ gap })` or `'gap-4'` inside `cm.cn(...)`).
  - **Valid values**: `0 | 0.5 | 1 | 1.5 | 2 | 2.5 | 3 | 4 | 5 | 6 | 8 | 10 | 12 | 16 | 20 | 24`.
- **Flex — `cm.flex(opts)`**: `direction` (`'row' | 'col' | 'row-reverse' | 'col-reverse'`), `align` (`'start' | 'center' | 'end' | 'stretch' | 'baseline'`), `justify` (`'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'`), `wrap` (`'wrap' | 'nowrap' | 'wrap-reverse'`, NOT boolean), `gap` (`'none' | 'xs' | 'sm' | 'md' | 'lg' | 'xl'`).
- **Text**: `cm.textSize('xs' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl')`, `cm.fontWeight('normal' | 'medium' | 'semibold' | 'bold' | 'extrabold')`, `cm.textPrimary`, `cm.textMuted`.
- **Surfaces, borders & radius**: `cm.surface`, `cm.surfaceSecondary`, `cm.borderAll`, `cm.borderB`, `cm.borderT`, `cm.roundedFull` (no parametric `cm.rounded(...)` — pass `'rounded-md'`/`'rounded-lg'` in `cm.cn(...)`).
- **Controls**: `cm.button({ variant: 'solid' | 'outline' | 'ghost' | 'link', color?: 'primary' | 'secondary' | 'error' | 'success' | 'warning', size?: 'xs' | 'sm' | 'md' | 'lg' })`, `cm.input()`.
- **Core `@molecule/app-ui-react` props**:
  - `Button`: `variant?: 'solid' | 'outline' | 'ghost' | 'link'`, `color?: 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info'`, `size`, `loading`, `fullWidth`.
  - `Input` / `Textarea`: standard HTML input/textarea props + `label`, `error`, `hint`, `size`, `onValueChange?: (v: string) => void`.
  - `Select`: `options: Array<{ value: string; label: string }>`, `value`, `onValueChange?: (v: string) => void`, `label`, `placeholder`, `error`.
  - `Badge`: `color`, `variant?: 'solid' | 'outline' | 'subtle'`, `size`, `rounded`. `Alert`: `status` (color), `title`, `variant`.
  - `Icon`: accepts Molecule `ComponentIconName` values (`search`, `plus`, `pencil`, `trash`, `check`, `x-mark`, `gear`, `home`, `globe`, `user`, `file`, `tag`, `reply`, `bookmark`, `heart`, `star`, `pin`, `filter`, `arrow-right`, `chevron-down`) — never guess Lucide names like `wrench` or `map-pin`.

```tsx
const cm = getClassMap()
<div className={cm.cn(cm.surface, cm.borderAll, cm.sp('p', 4), 'rounded-lg', cm.flex({ direction: 'col', gap: 'sm' }))}>
  <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>{title}</h2>
  <button className={cm.button({ variant: 'solid', color: 'primary', size: 'sm' })}>Save</button>
</div>
```

## Rules & Theming

- **Actions look like buttons**: use `variant: 'solid'` for primary actions, `'outline'` for secondary; reserve `'ghost'`/`'link'` for dismiss/toggle controls. Never wrap running prose in `<button>` or `<a>`.
- **Recoloring**: edit CSS variables in `app/src/theme.css` (`:root` + `[data-mol-mode='dark']`) if it exists, otherwise `app/src/bonds/app-theme-css-variables.ts`; update `BRAND_COLOR` / `APP_NAME` in `app/src/branding.ts` and `app/index.html`.
- **No external avatar/image CDNs** on server-fetched paths — use local assets or inline SVG data URIs for placeholders. Keep `@source inline(...)` directives in `index.css` so dynamic ClassMap utilities stay safelisted.
