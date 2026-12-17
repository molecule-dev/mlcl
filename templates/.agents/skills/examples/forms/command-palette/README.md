---
name: command-palette
intent: |
  - "Command palette"
  - "Cmd+K / Ctrl+K menu"
  - "Quick switcher to jump anywhere in the app"
  - "Keyboard-driven search for actions and pages"
  - "Spotlight-style launcher"
keywords:
  [
    command palette,
    cmd+k,
    ctrl+k,
    cmdk,
    quick switcher,
    launcher,
    spotlight,
    keyboard shortcuts,
    hotkeys,
    actions,
    fuzzy search,
    jump to,
  ]
---

# Command palette (Cmd+K / Ctrl+K)

**When to copy this example:** the user wants one keyboard shortcut that
opens a searchable list of pages and actions: a quick switcher,
"Spotlight for my app", or a Cmd+K menu.

**No API keys and no backend.** The palette state lives in the browser.
`@molecule/app-command-palette-cmdk` is a **headless** provider. It keeps the
open flag, the query, the nested-page stack and the fuzzy-filtered groups,
but it renders nothing and binds no key. `CommandPalette.tsx` renders the
dialog and binds the shortcut.

## What you'll install

```bash
npx mlcl add @molecule/app-command-palette @molecule/app-command-palette-cmdk --inject
npx mlcl add @molecule/app-keyboard-shortcuts @molecule/app-keyboard-shortcuts-hotkeys @molecule/app-keyboard-shortcuts-react --inject
```

Run these from the project root. The first line installs the palette core
and its provider. The second installs the keyboard-shortcuts layer that
binds Cmd+K / Ctrl+K: the core, the `hotkeys-js` provider, and the
`useKeyboardShortcut` React hook.

## Files in this example

| Path                                   | What it does                                                                                                                                                                                                                                                                                                                 |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/components/CommandPalette.tsx`    | Reusable renderer. Creates the instance with `createPalette()`, binds the toggle with `useKeyboardShortcut('mod+k')`, and renders a `<Modal>` with a combobox input, grouped results, `<kbd>` shortcut hints and an empty state. Handles ArrowUp/Down, Enter and Backspace (back one page). Also exports `formatShortcut()`. |
| `app/components/AppCommandPalette.tsx` | Concrete usage: translated "Go to" and "Actions" groups with `keywords`, a really-bound `shift+n` shortcut on "Create project", and a nested "Change language" page that lists the app's locales and calls `setLocale()`.                                                                                                    |
| `app/locales/en/commandPalette.ts`     | English copy for every `commandPalette.*` key.                                                                                                                                                                                                                                                                               |

Mount `<AppCommandPalette />` ONCE, in the app shell (top bar or root
layout), inside the router. `useNavigate()` needs the router context. The
component renders its own visible "Search… ⌘K" trigger button. Pass
`className` to style it, or `children` to replace its content.

## Bond wiring (app entry, e.g. `app/src/main.tsx`, ONCE)

`--inject` writes this for you. Check that it is there:

```typescript
import { setProvider as setCommandPaletteProvider } from '@molecule/app-command-palette'
import { provider as commandPaletteProvider } from '@molecule/app-command-palette-cmdk'
import { setProvider as setShortcutsProvider } from '@molecule/app-keyboard-shortcuts'
import { provider as shortcutsProvider } from '@molecule/app-keyboard-shortcuts-hotkeys'

setCommandPaletteProvider(commandPaletteProvider) // createPalette() throws without it
setShortcutsProvider(shortcutsProvider) // without it Cmd+K silently does nothing
```

## How it works

- **The instance has no change subscription.** After every mutation
  (`toggle`, `setQuery`, `pushPage`, `popPage`, `setGroups`) the component
  calls `rerender()` and then reads `isOpen()` / `getFilteredGroups()` again.
- **Running a command:** `onSelect()` returning a string opens the nested
  page with that id and keeps the palette open. Returning nothing runs the
  action and closes the palette. `close()` also clears the query and goes
  back to the root page.
- **Labels are translated before they reach the palette.** The palette
  never calls `t()`. Build `groups` and `pages` in a `useMemo` keyed on `t`,
  so a language switch rebuilds them.
- **Shortcut hints are real.** `formatShortcut('mod+k')` shows `⌘K` on macOS
  and `Ctrl+K` elsewhere, the same combos `useKeyboardShortcut` binds. Only
  label a command with a `shortcut` you actually bind.
- **Shortcuts do not fire while a text field has focus.** The hotkeys bond
  ignores keys typed into an `input`, `textarea`, `select` or contenteditable
  element. That is why Shift+N never interrupts typing, and also why Cmd+K
  does nothing inside a form field (use the trigger button there, or pass a
  custom `filter` to `createProvider()` from
  `@molecule/app-keyboard-shortcuts-hotkeys`). Inside the palette, Escape
  closes it through `<Modal>`.

## Anti-patterns

- Do not invent `@molecule/app-cmdk`, `@molecule/app-command-menu` or
  `@molecule/app-spotlight`, and do not install the `cmdk` npm package. The
  real packages are `@molecule/app-command-palette` (core) and
  `@molecule/app-command-palette-cmdk` (a headless provider modeled on cmdk,
  with no cmdk dependency).
- Do not expect `palette.open()` to show anything. The provider is
  headless: no dialog renders and no key is bound until your component does
  it. A palette that "opens" but never appears means nothing renders from
  `isOpen()`.
- Do not forget the keyboard-shortcuts bond. With no provider bonded,
  `useKeyboardShortcut` is a silent no-op, so the trigger button works but
  Cmd+K does nothing. Also do not write `ctrl+k`: Mac users expect ⌘K, and
  `mod+k` binds both.
- Do not call `getFilteredGroups()` once and keep the result in state. It
  is a snapshot. Re-read it after every `setQuery()` / `pushPage()`, or
  typing never narrows the list.
- Do not build `groups` / `pages` inline on every render. A new `pages`
  array rebuilds the instance (closing the palette mid-typing), and a new
  `groups` array re-syncs it on every keystroke. Memoize both.
- Do not pass raw English strings as `label`s, and do not show a
  `shortcut` hint for a combo nobody binds. The palette never translates, and
  a fake hint teaches users a key that does nothing.

## Verify

Press Cmd+K (macOS) or Ctrl+K → the dialog opens with focus in the input.
Type `sett` → only "Settings" remains. ArrowDown + Enter navigates and closes
the palette. Escape closes it. Choose "Change language…" → the language list
opens. Backspace in the empty field goes back. Typing `zzzz` shows the
"No results" empty state. Outside any text field, Shift+N opens
`/projects/new`.
