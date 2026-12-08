import type { ReactNode } from 'react'

import { getClassMap } from '@molecule/app-ui'

import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

interface ForjaTopBarProps {
  /** Page title rendered as an h1. */
  title: string
  /** Optional eyebrow above the title (e.g. weekday + "Today" pill). */
  eyebrow?: ReactNode
  /** Optional action slot (date pickers, segmented controls, etc.). */
  actions?: ReactNode
}

/**
 * Page-header bar for Forja's signed-in shell.
 *
 * Sits above the main canvas; renders a title (and optional eyebrow), with
 * the standard ThemeToggle + UserMenu chrome on the right. Actions slot
 * in between for page-specific controls.
 *
 * Translated from calorie-counter's NoshTopBar.tsx.
 */
export function ForjaTopBar({ title, eyebrow, actions }: ForjaTopBarProps) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 'sm' }),
        cm.when({ from: 'md' }).flexDirection('row'),
        cm.when({ from: 'md' }).alignItems('end'),
        cm.when({ from: 'md' }).justifyContent('between'),
      )}
    >
      <div>
        {eyebrow ? (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('mb', 2),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.18 }),
            )}
          >
            {eyebrow}
          </div>
        ) : null}
        <h1
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.textColor('on-surface'),
            cm.letterSpacing('tight'),
          )}
        >
          {title}
        </h1>
      </div>
      <div className={cm.flex({ align: 'center', gap: 'sm' })}>
        {actions}
        {/* Theme + account chrome — styled so they don't render as bare
            browser controls on the page-header bar. */}
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.borderWidth(undefined, 'left'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.sp('pl', 3),
          )}
        >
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
      </div>
    </div>
  )
}
