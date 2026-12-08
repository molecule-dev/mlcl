import type { ReactNode } from 'react'

import { getClassMap } from '@molecule/app-ui'

interface PageHeaderProps {
  /** Small uppercase eyebrow line above the heading. Optional. */
  eyebrow?: string
  /** Main page heading. */
  heading: string
  /** Description rendered under the heading. Optional. */
  description?: string
  /** Slot rendered to the right (action buttons). Optional. */
  actions?: ReactNode
}

/**
 * Standard signed-in page header — periwinkle eyebrow line, large
 * heading, muted description, optional right-aligned actions.
 */
export function PageHeader({ eyebrow, heading, description, actions }: PageHeaderProps) {
  const cm = getClassMap()
  return (
    <header
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 'md' }),
        cm.sp('mb', 6),
        cm.when({ from: 'md' }).flexDirection('row'),
        cm.when({ from: 'md' }).alignItems('end'),
        cm.when({ from: 'md' }).justifyContent('between'),
      )}
    >
      <div>
        {eyebrow && (
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.sp('mb', 2),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
              cm.fontFamily('mono'),
            )}
          >
            {eyebrow}
          </p>
        )}
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {heading}
        </h1>
        {description && (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 1),
              cm.textColor('on-surface-variant'),
              cm.maxW('2xl'),
            )}
          >
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexShrink(0))}>
          {actions}
        </div>
      )}
    </header>
  )
}

export default PageHeader
