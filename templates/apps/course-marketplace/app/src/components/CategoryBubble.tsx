/**
 * Category bubble — round emoji/icon tile with title + course count
 * underneath. Used in the Landing page's "Explore the Archive" strip.
 *
 * Pattern translated from blog-style editorial category chips into
 * the Lectura purple/gold palette.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type CategoryBubbleProps = {
  emoji: string
  label: string
  courseCount: number
  to?: string
}

export function CategoryBubble({ emoji, label, courseCount, to = '/browse' }: CategoryBubbleProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <Link
      to={to}
      data-mol-id={`category-${label.toLowerCase()}`}
      className={cm.cn(cm.flex({ direction: 'col', align: 'center', gap: 4 }), 'group')}
    >
      <div
        className={cm.cn(
          cm.w(20),
          cm.h(20),
          cm.flex({ align: 'center', justify: 'center' }),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('full'),
          cm.textSize('3xl'),
          cm.shadow('sm'),
          cm
            .when({ group: 'hover' })
            .shadow({ x: 0, y: 12, blur: 32, color: { rgb: [75, 8, 201], alpha: 0.12 } }),
          cm.when({ group: 'hover' }).translateY(-1),
          cm.transition('all'),
        )}
        aria-hidden="true"
      >
        {emoji}
      </div>
      <div className={cm.cn(cm.textAlign('center'))}>
        <h3 className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'), cm.textColor('on-surface'))}>
          {label}
        </h3>
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {t(
            'categoryBubble.courses',
            { count: courseCount },
            { defaultValue: '{{count}} courses' },
          )}
        </p>
      </div>
    </Link>
  )
}

export default CategoryBubble
