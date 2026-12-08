import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type CategoryTone, getCategoryAccent } from '../lib/categoryTone.js'

export interface SessionCardItem {
  id: string
  title: string
  instructor: string
  durationMinutes: number
  category: CategoryTone
  /** Translated category label, e.g. "Sleep". */
  categoryLabel: string
  /** Optional one-line description (used as the sub-headline when present). */
  description?: string
}

interface SessionCardProps {
  session: SessionCardItem
}

/**
 * Editorial session tile — used on Library, Home recommendations, and
 * Search results.
 *
 * Translated from personal-finance's AccountCard.tsx (rounded-xl shadow-sm
 * card with a colored icon block + uppercase label + bold value), retuned
 * to Stillpoint's category-tinted hover treatment.
 */
export function SessionCard({ session }: SessionCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const accent = getCategoryAccent(session.category)

  return (
    <Link
      to={`/sessions/${session.id}`}
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between', gap: 'md' }),
        cm.sp('p', 5),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline', undefined, 20),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('all'),
        'group',
        cm.h('full'),
      )}
    >
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }))}>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(12),
            cm.h(12),
            cm.cornerRadius('xl'),
            cm.shadow('sm'),
            cm.when({ group: 'hover' }).scale(110),
            cm.transition('transform'),
          )}
          style={{ backgroundColor: accent.softBg, color: accent.fg }}
        >
          <span
            aria-hidden="true"
            className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            {accent.icon}
          </span>
        </div>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.cornerRadius('full'),
          )}
          style={{ backgroundColor: accent.softBg, color: accent.fg }}
        >
          {session.categoryLabel}
        </span>
      </div>

      <div>
        <h3
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('lg'),
            cm.textColor('on-surface'),
            cm.letterSpacing('tight'),
            cm.lineHeight('snug'),
          )}
        >
          {session.title}
        </h3>
        {session.description ? (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 2),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {session.description}
          </p>
        ) : null}
      </div>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('pt', 2),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline', undefined, 30),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.fontWeight('medium'),
          )}
        >
          {session.instructor
            ? t('sessionCard.with', { name: session.instructor }, { defaultValue: 'with {{name}}' })
            : null}
        </span>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textColor('primary'),
            cm.tabularNumbers,
          )}
        >
          <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
            schedule
          </span>
          {t(
            'common.minutesMin',
            { minutes: session.durationMinutes },
            { defaultValue: '{{minutes}} min' },
          )}
        </span>
      </div>
    </Link>
  )
}
