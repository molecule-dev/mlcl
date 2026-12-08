import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { CategoryPill, type ClipCategory } from './CategoryPill.js'
import { KbdBadge } from './KbdBadge.js'

export interface PaletteResult {
  id: string
  /** Material symbol icon name. */
  icon: string
  /** Single-line preview. */
  preview: string
  /** Category for the badge on the right. */
  category: ClipCategory
  /** Shortcut shown on the right (e.g. "↵" or "⌘2"). */
  shortcut: string
  /** Tint icon color (hex). Optional. */
  iconColor?: string
}

interface CommandPaletteCardProps {
  /** Pre-filled query to render in the search box (no user typing here). */
  query?: string
  /** Active result index (highlighted row). */
  activeIndex?: number
  /** Result rows. */
  results: ReadonlyArray<PaletteResult>
  /** Footer right-side label. Defaults to product name. */
  footerLabel?: string
}

/**
 * Static command-palette mockup card. Used on the Landing hero and on
 * the CommandPalette page to demonstrate keyboard-driven retrieval.
 *
 * NOT interactive — purely visual. The real palette is wired up via
 * `@molecule/app-command-palette-cmdk` on the CommandPalette page.
 */
export function CommandPaletteCard({
  query = '',
  activeIndex = 0,
  results,
  footerLabel = `${APP_NAME} Pro`,
}: CommandPaletteCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.w('full'),
        cm.maxW({ px: 560 }),
        cm.sp('mx', 'auto'),
        cm.bgColor('surface'),
        cm.cornerRadius('xl'),
        cm.overflow('hidden'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
      )}
      style={{
        boxShadow: '0 20px 50px -12px rgba(91,106,191,0.18), 0 0 0 1px rgba(91,106,191,0.08)',
      }}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface-container-lowest'),
        )}
      >
        <span
          aria-hidden="true"
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textColor('on-surface-variant'),
            cm.sp('mr', 3),
            cm.textSize('xl'),
          )}
        >
          search
        </span>
        <span
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('medium'),
            cm.flexFactor(1),
            cm.fontFamily('mono'),
            cm.textColor('on-surface'),
            cm.textTruncate,
          )}
        >
          {query}
          <span
            className={cm.cn(cm.sp('ml', 0.5), cm.textColor('primary'), cm.animation('pulse'))}
            aria-hidden="true"
          >
            |
          </span>
        </span>
        <KbdBadge>esc</KbdBadge>
      </div>

      <ul className={cm.cn(cm.sp('p', 2), cm.spaceBetween(0.5, 'vertical'))}>
        {results.map((result, idx) => {
          const isActive = idx === activeIndex
          return (
            <li
              key={result.id}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.transition('colors'),
                'group',
                isActive
                  ? cm.bgColor('primary-container', 30)
                  : cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              )}
            >
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.minW(0),
                  cm.flexFactor(1),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'), cm.flexShrink(0))}
                  style={{
                    color:
                      result.iconColor ??
                      (isActive ? 'var(--color-primary)' : 'var(--color-icon-neutral)'),
                  }}
                >
                  {result.icon}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textTruncate,
                    cm.fontFamily('mono'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {result.preview}
                </span>
              </span>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.flexShrink(0),
                  cm.sp('ml', 3),
                )}
              >
                <CategoryPill category={result.category} compact />
                <KbdBadge>{result.shortcut}</KbdBadge>
              </span>
            </li>
          )
        })}
      </ul>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 4),
          cm.sp('py', 2),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface-container-lowest'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
            <KbdBadge>↑</KbdBadge>
            <KbdBadge>↓</KbdBadge>
            <span className={cm.cn(cm.sp('ml', 1))}>
              {t('commandPalette.footerNavigate', {}, { defaultValue: 'to navigate' })}
            </span>
          </span>
          <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
            <KbdBadge>↵</KbdBadge>
            <span className={cm.cn(cm.sp('ml', 1))}>
              {t('commandPalette.footerPaste', {}, { defaultValue: 'to paste' })}
            </span>
          </span>
        </div>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.textColor('primary'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            cm.fontFamily('mono'),
          )}
        >
          {footerLabel}
        </span>
      </div>
    </div>
  )
}

export default CommandPaletteCard
