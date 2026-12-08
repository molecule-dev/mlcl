import type { ReactNode } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

export interface AiImageGeneratorTopBarProps {
  title: string
  /** Optional subtitle / breadcrumb shown beneath the title in muted ink. */
  subtitle?: string
  /** Optional credits balance pill — pass a formatted number. */
  credits?: number
  /** Slot for action buttons rendered to the right of the title. */
  actions?: ReactNode
}

/**
 * Sticky page title bar paired with the sidebar layout — title + breadcrumb on
 * the left, credits pill, theme toggle and user menu on the right. The mobile
 * menu trigger lives in the shared `ResponsiveAppShell`'s own top bar, so this
 * bar sticks just below it below the `md` breakpoint (`top-14`) and flush with
 * the viewport edge from `md` up. Glass-tint background blends with the dreamy
 * gradient surface.
 */
export function AiImageGeneratorTopBar({
  title,
  subtitle,
  credits,
  actions,
}: AiImageGeneratorTopBarProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <header
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
        cm.sp('px', 4),
        cm.when({ from: 'md' }).sp('px', 8),
        cm.sp('py', 4),
        cm.position('sticky'),
        cm.offset('top', 14),
        cm.when({ from: 'md' }).offset('top', 0),
        cm.zIndex(30),
        cm.bgColor('surface', 80),
        cm.backdropBlur('xl'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 10),
        cm.minW(0),
      )}
    >
      <div
        className={
          cm.flex({ align: 'center', gap: 'sm' }) + ' ' + cm.cn(cm.minW(0), cm.flexFactor(1))
        }
      >
        <div className={cm.flex({ direction: 'col' }) + ' ' + cm.minW(0)}>
          <h1
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
              cm.textTruncate,
            )}
          >
            {title}
          </h1>
          {subtitle && (
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 0.5),
                cm.textTruncate,
                cm.maxW('[60ch]'),
              )}
            >
              {subtitle}
            </p>
          )}
        </div>
      </div>
      <div className={cm.flex({ align: 'center', gap: 'sm' }) + ' ' + cm.flexShrink(0)}>
        {actions}
        {typeof credits === 'number' && (
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.bgColor('primary-container', 40),
              cm.textColor('primary'),
              cm.borderWidth(),
              cm.borderColor('primary', undefined, 20),
            )}
            title={t('topBar.creditsTooltip', {}, { defaultValue: 'Generation credits' })}
          >
            <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 16 }}>
              token
            </span>
            <span className={cm.cn(cm.fontFamily('mono'))}>{credits.toLocaleString()}</span>
          </span>
        )}
        {/* Styled hosts for the shared controls — bare, they read as
            unstyled browser widgets bolted onto the styled bar. */}
        <div
          className={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
            cm.cornerRadius('lg'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
          )}
        >
          <ThemeToggle />
        </div>
        <div
          className={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
          )}
        >
          <UserMenu />
        </div>
      </div>
    </header>
  )
}
