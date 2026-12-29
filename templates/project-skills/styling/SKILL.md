---
name: styling
description: Styling with the ClassMap system. Typed style primitives, conditions, app declarations, and UI components. No raw Tailwind.
---

# Styling with ClassMap

Style every page and component with `@molecule/app-ui-react` components and `getClassMap()` from `@molecule/app-ui`. Do NOT create custom page/component `.css` files and do NOT add custom component class selectors in `index.css` or `theme.css`. Put palette tokens (`--color-*`, `--mol-color-*`, `--font-*`) in `theme.css` (`:root` and `[data-mol-mode='dark']`). For reusable visual effects that ClassMap does not model directly (radial glows, dot grids, masks), define `@utility <name>` in `src/index.css`, declare it in `src/app-styles.d.ts` (`interface AppStyles`), and consume it with `cm.appStyle('name')`.

Call `const cm = getClassMap()` **inside the component body** (never at module scope, which throws before `setupProviders()` runs). For module-level lookup tables, use getters (`get tone() { return getClassMap().bgColor('primary') }`) or functions (`() => getClassMap().sp('p', 4)`). Import UI primitives (`Button`, `Input`, `Select`, `Textarea`, `Card`, `Badge`, `Modal`, `Alert`, `Spinner`) from `@molecule/app-ui-react`.

Raw styling-library class names (Tailwind utilities like `'p-4'`, `'rounded-lg'`, `'bg-primary'`) are forbidden by `molecule-local/no-raw-class-names`. Always use typed `cm.*` methods (or run `eslint --fix` to convert them).

## Quick Reference (Typed Primitives)

- **Combine classes**: `cm.cn(...)` joins classes and (with `@molecule/app-styling-tailwind` bonded) merges conflicting utilities via `tailwind-merge` (later wins). For values only known at runtime (e.g. a dynamic pixel width), use inline `style={{ ... }}` (or `style={{ ...cm.sp({ pr: 2 }) }}`).
- **Spacing**:
  - `cm.sp(side, value)`: `side` is `'p' | 'px' | 'py' | 'pt' | 'pr' | 'pb' | 'pl' | 'm' | 'mx' | 'my' | 'mt' | 'mr' | 'mb' | 'ml' | 'ms' | 'me'`. `value` is a spacing step (`0`, `0.5`..`11.5` in `0.5` steps, `12`, `14`, `16`, `20`, `24`, `28`, `32`, `36`, `40`, `44`, `48`, `52`, `56`, `60`, `64`, `72`, `80`, `96`), a `Measure` (`{ px: 12 }`, `{ rem: 1.5 }`), `{ safeArea: 'top' | 'bottom' | 'left' | 'right' }` (single-side padding/margin), or (margins only) negative steps and `'auto'`.
  - `cm.stack(scale)`, `cm.gap(scale)`, `cm.rowGap(scale)`, `cm.columnGap(scale)`, `cm.spaceBetween(scale, axis)`.
- **Layout & sizing**: `cm.display('flex' | 'inline-flex' | 'grid' | 'block' | 'inline-block' | 'inline' | 'hidden' | 'contents')`, `cm.flex({ direction, align, justify, wrap, gap })` (note: `wrap` takes `'wrap' | 'nowrap' | 'wrap-reverse'`, e.g. `cm.flex({ direction: 'row', align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' })`, never boolean `true`), `cm.grid({ cols, gap, responsive })`, `cm.gridColumns(1..12)`, `cm.gridRows(1..12)`, `cm.gridTemplate(tracks, axis)`, `cm.gridAutoTracks(track, axis)`, `cm.alignItems(...)`, `cm.justifyContent(...)`, `cm.justifyItems(...)`, `cm.justifySelf(...)`, `cm.alignSelf(...)`, `cm.flexWrap('wrap' | 'nowrap' | 'wrap-reverse')`, `cm.flexFactor(...)`, `cm.flexShrink(...)`, `cm.flexGrow(...)`, `cm.w(...)`, `cm.h(...)`, `cm.minW(...)`, `cm.minH(...)`, `cm.maxW(...)`, `cm.maxH(...)`, `cm.overflow(value, axis)`, `cm.position(...)`, `cm.offset(side, value)`, `cm.inset(...)`, `cm.zIndex(...)`, `cm.boxSizing(...)`, `cm.visibility(...)`, `cm.scrollBehavior(...)`, `cm.hideScrollbar` (string property).
- **Colours**: `cm.textColor(color, alpha?)`, `cm.bgColor(color, alpha?)`, `cm.borderColor(color, side?, alpha?)`, `cm.ringColor(color, alpha?)`, `cm.outlineColor(color, alpha?)`, `cm.gradientFrom/Via/To(color, alpha?)`. Accepts semantic theme roles (`'primary'`, `'on-primary'`, `'surface'`, `'surface-container'`, `'on-surface'`, `'on-surface-variant'`, `'outline'`, `'error'`, `'success'`, `'warning'`, ...), standard palette names (`'emerald-500'`), CSS variables (`{ var: '--chart-color', fallback?: 'surface' }`), hex (`'#1a1a2e'`), or app colours declared in `src/app-colors.d.ts`.
- **Typography**: `cm.textSize('xs' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl' | '7xl' | '8xl' | '9xl' | Measure)`, `cm.fontWeight('thin' | 'extralight' | 'light' | 'normal' | 'medium' | 'semibold' | 'bold' | 'extrabold' | 'black' | number)`, `cm.fontFamily('sans' | 'serif' | 'mono' | 'body' | 'label' | 'display' | 'headline' | keyof AppFonts)`, `cm.letterSpacing(...)`, `cm.lineHeight(...)`, `cm.textAlign(...)`, `cm.textTransform(...)`, `cm.textDecoration(...)`, `cm.whiteSpace(...)`, `cm.wordBreak(...)`, `cm.lineClamp(1..6)`, `cm.textTruncate`, `cm.tabularNumbers`, `cm.antialiased`.
- **Surfaces, borders & effects**: `cm.surface`, `cm.surfaceSecondary`, `cm.borderAll`, `cm.borderWidth(width?, side?)`, `cm.borderStyle(...)`, `cm.cornerRadius('default' | 'none' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | 'full' | Measure, corners?)`, `cm.cornerRadii({ 'top-left', ... })`, `cm.roundedFull`, `cm.shadow(...)`, `cm.ring(...)`, `cm.outline(...)`, `cm.outlineStyle(...)`, `cm.opacity(0..100)` (whole percent, never `0.5`), `cm.blur(...)`, `cm.backdropBlur(...)`, `cm.brightness(wholePercent)`, `cm.grayscale(percent?)`, `cm.bgGradient({ angle | to, stops })`, `cm.bgImage(url)`.
- **Motion**: `cm.transition(kind?)`, `cm.duration(ms)`, `cm.ease(...)`, `cm.animation('none' | 'spin' | 'ping' | 'pulse' | 'bounce')`, `cm.enter({ opacity?, scale?, side? }?)`, `cm.exit({ opacity?, scale?, side? }?)`, `cm.scale(...)`, `cm.rotate(...)`, `cm.rotateX(...)`, `cm.rotateY(...)`, `cm.skewX(...)`, `cm.skewY(...)`, `cm.preserve3d`, `cm.translateX(...)`, `cm.translateY(...)`.
- **Conditions (`cm.when(condition)`)**: applies any primitive under `on` (`'hover' | 'focus' | 'focus-visible' | 'focus-within' | 'active' | 'disabled' | 'enabled' | 'open'` or an array), `group`/`peer` (with optional `name`), `from`/`below` (`'sm' | 'md' | 'lg' | 'xl'` or `{ px: 480 }`), `dark`, `first`, `last`, `rtl`, `print`, `part` (`'placeholder' | 'selection' | 'marker' | 'before' | 'after'`), `children` (`true` or element tag), `descendants` (element tag), or `important: true`.
- **App-specific colours, fonts & bespoke styles**:
  - Custom theme colours: declare in `src/app-colors.d.ts` (`declare module '@molecule/app-ui' { interface AppColors { accent: true } }`), then pass to `cm.bgColor('accent')` etc.
  - Custom font families: declare in `src/app-fonts.d.ts` (`interface AppFonts`), then call `cm.fontFamily('Inter')`.
  - Bespoke CSS `@utility` effects (radial glows, masks) or plugin styles (`prose`): define `@utility` in `src/index.css`, declare in `src/app-styles.d.ts` (`interface AppStyles`), and call `cm.appStyle('name')`.
- **Controls & `@molecule/app-ui-react` props**:
  - `cm.button({ variant: 'solid' | 'outline' | 'ghost' | 'link', color?: 'primary' | 'secondary' | 'error' | 'success' | 'warning', size?: 'xs' | 'sm' | 'md' | 'lg' })`, `cm.input()`.
  - `Button`: `variant`, `color` (`'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info'`), `size`, `loading`, `fullWidth`.
  - `Input` / `Textarea`: standard HTML props + `label`, `error`, `hint`, `size`, `onValueChange?: (v: string) => void`.
  - `Select`: `options: Array<{ value: string; label: string }>`, `value`, `onValueChange?: (v: string) => void`, `label`, `placeholder`, `error`.
  - `Badge`: `color`, `variant?: 'solid' | 'outline' | 'subtle'`, `size`, `rounded`. `Alert`: `status`, `title`, `variant`.
  - `Icon`: accepts Molecule `ComponentIconName` values (`search`, `plus`, `pencil`, `trash`, `check`, `x-mark`, `gear`, `home`, `globe`, `user`, `file`, `tag`, `reply`, `bookmark`, `heart`, `star`, `pin`, `filter`, `arrow-right`, `chevron-down`).

```tsx
export function SampleCard({
  title,
  summary,
  tags,
  onOpen,
}: {
  title: string
  summary: string
  tags: string[]
  onOpen: () => void
}) {
  const cm = getClassMap()
  return (
    <article
      className={cm.cn(
        cm.surface,
        cm.borderAll,
        cm.sp('p', 5),
        cm.cornerRadius('xl'),
        cm.flex({ direction: 'col', gap: 'md' }),
        cm.transition('all'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.when({ from: 'md' }).sp('p', 6),
      )}
    >
      <div
        className={cm.flex({
          direction: 'row',
          align: 'center',
          justify: 'between',
          wrap: 'wrap',
          gap: 'sm',
        })}
      >
        <h2
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
          )}
        >
          {title}
        </h2>
        <div className={cm.flex({ direction: 'row', wrap: 'wrap', gap: 'xs' })}>
          {tags.map((tag) => (
            <Badge key={tag} variant="subtle" size="sm">
              {tag}
            </Badge>
          ))}
        </div>
      </div>
      <p
        className={cm.cn(
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
          cm.lineHeight('relaxed'),
        )}
      >
        {summary}
      </p>
      <div className={cm.flex({ direction: 'row', justify: 'end', gap: 'sm' })}>
        <Button variant="solid" color="primary" size="sm" onClick={onOpen}>
          Open
        </Button>
      </div>
    </article>
  )
}
```

## Rules, Build Scanning & Theming

- **Statically readable arguments**: `@molecule/app-vite-config-default` reads every `cm.*` call in source via `classesUsedIn` and passes the exact classes to Tailwind at build time. No manual `@source inline(...)` safelists are needed. Pass literals or finite unions to `cm.*` methods (for open-ended values only known at runtime, use inline `style`).
- **Actions look like buttons**: use `variant: 'solid'` for primary actions, `'outline'` for secondary; reserve `'ghost'`/`'link'` for dismiss/toggle controls. Never wrap running prose in `<button>` or `<a>`.
- **Recoloring**: edit CSS variables in `app/src/theme.css` (`:root` + `[data-mol-mode='dark']`) if it exists, otherwise `app/src/bonds/app-theme-css-variables.ts`; update `BRAND_COLOR` / `APP_NAME` in `app/src/branding.ts` and `app/index.html`.
- **No external avatar/image CDNs** on server-fetched paths: use local assets or inline SVG data URIs for placeholders.
