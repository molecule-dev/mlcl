import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useReducer,
  useRef,
  useState,
} from 'react'

import {
  type CommandGroup,
  type CommandItem,
  type CommandPage,
  type CommandPaletteInstance,
  createPalette,
} from '@molecule/app-command-palette'
import { useKeyboardShortcut } from '@molecule/app-keyboard-shortcuts-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Modal } from '@molecule/app-ui-react'

const cm = getClassMap()

type Translate = ReturnType<typeof useTranslation>['t']

/** macOS shows ⌘/⇧/⌥ glyphs; every other platform spells the modifier out. */
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent)

/**
 * Formats a key combo for display: `'mod+k'` is `⌘K` on macOS and `Ctrl+K`
 * elsewhere, matching what `useKeyboardShortcut` actually binds. Modifier
 * names go through `t()` (German keyboards say "Strg", not "Ctrl").
 *
 * @param combo - A combo in `useKeyboardShortcut` syntax, e.g. `'mod+shift+p'`.
 * @param t - The translate function from `useTranslation()`.
 * @returns The label to render inside a `<kbd>`.
 */
export function formatShortcut(combo: string, t: Translate): string {
  const parts = combo
    .toLowerCase()
    .split('+')
    .map((part) => {
      if (part === 'mod') {
        return isMac ? '⌘' : t('commandPalette.keys.ctrl', undefined, { defaultValue: 'Ctrl' })
      }
      if (part === 'shift') {
        return isMac ? '⇧' : t('commandPalette.keys.shift', undefined, { defaultValue: 'Shift' })
      }
      if (part === 'alt') {
        return isMac ? '⌥' : t('commandPalette.keys.alt', undefined, { defaultValue: 'Alt' })
      }
      return part.length === 1 ? part.toUpperCase() : part
    })
  return parts.join(isMac ? '' : '+')
}

export interface CommandPaletteProps {
  /**
   * Root-page command groups. Every `label` must ALREADY be translated — the
   * palette never translates. Memoize it (`useMemo`): a new array re-syncs the
   * palette's groups.
   */
  groups: CommandGroup[]
  /**
   * Nested pages. A command whose `onSelect` returns a page id opens that page.
   * Memoize it: a new array rebuilds the palette instance (and closes it).
   */
  pages?: CommandPage[]
  /** Key combo that toggles the palette. `mod` is Cmd on macOS and Ctrl elsewhere. */
  shortcut?: string
  /** Whether ArrowUp/ArrowDown wrap around at the ends of the list. */
  loop?: boolean
  /** Extra classes for the visible trigger button. */
  className?: string
  /** Trigger button content. Defaults to "Search…" plus the shortcut hint. */
  children?: ReactNode
}

/**
 * A Cmd+K / Ctrl+K command palette on `@molecule/app-command-palette`.
 *
 * The bonded provider (`@molecule/app-command-palette-cmdk`) is HEADLESS: it
 * keeps the open flag, the query, the page stack and the fuzzy-filtered groups,
 * but renders nothing and binds no key. This component owns all of that:
 *
 * - the shortcut, through `useKeyboardShortcut` (a no-op until a
 *   keyboard-shortcuts provider such as `@molecule/app-keyboard-shortcuts-hotkeys`
 *   is bonded);
 * - the dialog (`<Modal>`, which traps focus and closes on Escape / backdrop);
 * - keyboard navigation: ArrowUp/ArrowDown move the highlight, Enter runs it,
 *   Backspace in an empty field goes back one page;
 * - running a command: `onSelect()` returning a string opens that page,
 *   anything else closes the palette.
 *
 * The instance has no change subscription, so every mutation is followed by
 * `rerender()` — skip it and the list shows stale results.
 */
export function CommandPalette({
  groups,
  pages,
  shortcut = 'mod+k',
  loop = true,
  className,
  children,
}: CommandPaletteProps) {
  const { t } = useTranslation()
  const [palette, setPalette] = useState<CommandPaletteInstance | null>(null)
  const [, rerender] = useReducer((n: number) => n + 1, 0)
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const baseId = useId()
  const listId = `${baseId}-list`
  const optionId = (commandId: string): string => `${baseId}-option-${commandId}`

  // One instance per `pages` value. Created in an effect (not useMemo) so React
  // StrictMode's mount → cleanup → mount cycle gets a fresh instance instead of
  // reusing one whose pages `destroy()` already cleared.
  useEffect(() => {
    const instance = createPalette({ groups: [], pages, loop })
    setPalette(instance)
    return () => instance.destroy()
  }, [pages, loop])

  // Groups carry closures (navigate, setLocale…) and translated labels, so push
  // every new array into the live instance.
  useEffect(() => {
    if (!palette) return
    palette.setGroups(groups)
    rerender()
  }, [palette, groups])

  const isOpen = palette?.isOpen() ?? false

  const toggle = (): void => {
    if (!palette) return
    palette.toggle()
    setActive(0)
    rerender()
  }

  const close = (): void => {
    if (!palette) return
    palette.close() // also clears the query and returns to the root page
    setActive(0)
    rerender()
  }

  useKeyboardShortcut(shortcut, toggle, {
    description: t('commandPalette.shortcutDescription', undefined, {
      defaultValue: 'Open the command palette',
    }),
  })

  const filtered = palette && isOpen ? palette.getFilteredGroups() : []
  const selectable = filtered.flatMap((group) => group.commands).filter((c) => !c.disabled)
  const activeIndex = Math.min(active, Math.max(selectable.length - 1, 0))
  const activeCommand: CommandItem | undefined = selectable[activeIndex]

  // Keep the highlighted option visible while arrowing through a long list.
  const activeCommandId = activeCommand?.id
  useEffect(() => {
    if (!activeCommandId) return
    document
      .getElementById(`${baseId}-option-${activeCommandId}`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [baseId, activeCommandId])

  const run = (command: CommandItem): void => {
    if (!palette || command.disabled) return
    const target = command.onSelect()
    if (typeof target === 'string') {
      palette.pushPage(target) // drill into a nested page; the palette stays open
    } else {
      palette.close()
    }
    setActive(0)
    rerender()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (!palette) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (selectable.length === 0) return
      const next = activeIndex + (event.key === 'ArrowDown' ? 1 : -1)
      const last = selectable.length - 1
      setActive(
        loop ? (next < 0 ? last : next > last ? 0 : next) : Math.min(Math.max(next, 0), last),
      )
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (activeCommand) run(activeCommand)
    } else if (event.key === 'Backspace' && palette.getQuery() === '' && palette.popPage()) {
      event.preventDefault()
      setActive(0)
      rerender()
    }
  }

  const currentPageId = palette?.getCurrentPage() ?? 'root'
  const currentPage = pages?.find((page) => page.id === currentPageId)
  const query = palette?.getQuery() ?? ''

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="dialog"
        className={cm.cn(cm.button({ variant: 'outline', size: 'sm' }), className)}
        data-mol-id="command-palette-trigger"
      >
        {children ?? (
          <>
            <span>{t('commandPalette.trigger', undefined, { defaultValue: 'Search…' })}</span>
            <kbd className={cm.kbd}>{formatShortcut(shortcut, t)}</kbd>
          </>
        )}
      </button>

      <Modal
        open={isOpen}
        onClose={close}
        size="md"
        showCloseButton={false}
        initialFocus={inputRef}
        aria-label={t('commandPalette.ariaLabel', undefined, { defaultValue: 'Command palette' })}
        data-mol-id="command-palette"
      >
        <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
          {currentPage ? (
            <div className={cm.flex({ align: 'center', gap: 'sm' })}>
              <button
                type="button"
                onClick={() => {
                  palette?.popPage()
                  setActive(0)
                  rerender()
                  inputRef.current?.focus()
                }}
                className={cm.button({ variant: 'ghost', size: 'xs' })}
              >
                {t('commandPalette.back', undefined, { defaultValue: 'Back' })}
              </button>
              <span className={cm.cn(cm.textSize('sm'), cm.textMuted)}>{currentPage.label}</span>
            </div>
          ) : null}

          <div className={cm.searchField}>
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded={isOpen}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={activeCommand ? optionId(activeCommand.id) : undefined}
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(event) => {
                palette?.setQuery(event.target.value)
                setActive(0)
                rerender()
              }}
              onKeyDown={onKeyDown}
              placeholder={
                currentPage?.placeholder ??
                t('commandPalette.placeholder', undefined, {
                  defaultValue: 'Type a command or search…',
                })
              }
              className={cm.searchFieldInput}
              data-mol-id="command-palette-input"
            />
          </div>

          <div
            id={listId}
            role="listbox"
            className={cm.cn(cm.resultList, cm.maxH(96), cm.overflow('auto', 'y'))}
          >
            {filtered.length === 0 ? (
              <p className={cm.resultEmpty} data-mol-id="command-palette-empty">
                {t(
                  'commandPalette.empty',
                  { query },
                  { defaultValue: 'No results for "{{query}}"' },
                )}
              </p>
            ) : (
              filtered.map((group) => (
                <div key={group.id} role="group" aria-labelledby={`${baseId}-group-${group.id}`}>
                  <div id={`${baseId}-group-${group.id}`} className={cm.dropdownLabel}>
                    {group.label}
                  </div>
                  {group.commands.map((command) => {
                    const isActive = command.id === activeCommand?.id
                    return (
                      <div
                        key={command.id}
                        id={optionId(command.id)}
                        role="option"
                        aria-selected={isActive}
                        aria-disabled={command.disabled || undefined}
                        onMouseDown={(event) => event.preventDefault()} // keep focus in the input
                        onMouseMove={() => {
                          const index = selectable.indexOf(command)
                          if (index >= 0 && index !== activeIndex) setActive(index)
                        }}
                        onClick={() => run(command)}
                        className={cm.cn(
                          cm.resultItem,
                          cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                          isActive && cm.resultItemActive,
                          command.disabled && cm.controlDisabled,
                        )}
                        data-mol-id={`command-palette-option-${command.id}`}
                      >
                        <span className={cm.resultTitle}>{command.label}</span>
                        {command.shortcut ? <kbd className={cm.kbd}>{command.shortcut}</kbd> : null}
                      </div>
                    )
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>
    </>
  )
}

export default CommandPalette
