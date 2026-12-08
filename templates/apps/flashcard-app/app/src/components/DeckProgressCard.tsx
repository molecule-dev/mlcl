/**
 * Deck row — colored category dot, name + description, three pill counts
 * (due / new / cards), segmented progress bar (mastered/learning/new), CTA.
 *
 * Translated from lms's CourseCard.tsx + personal-finance's ActivityRow patterns.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface DeckProgressCardProps {
  id: string
  name: string
  description: string
  category: string
  cardCount: number
  dueCount: number
  newCount: number
  retentionRate: number
}

const CATEGORY_HEX: Record<string, string> = {
  language: 'var(--color-category-language)',
  science: 'var(--color-category-science)',
  humanities: 'var(--color-category-humanities)',
  professional: 'var(--color-category-professional)',
  personal: 'var(--color-category-personal)',
}

export function DeckProgressCard({
  id,
  name,
  description,
  category,
  cardCount,
  dueCount,
  newCount,
  retentionRate,
}: DeckProgressCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const masteredCount = Math.max(0, cardCount - dueCount - newCount)
  const masteredPct = cardCount > 0 ? Math.round((masteredCount / cardCount) * 100) : 0
  const duePct = cardCount > 0 ? Math.round((dueCount / cardCount) * 100) : 0
  const newPct = cardCount > 0 ? Math.round((newCount / cardCount) * 100) : 0
  const accent = CATEGORY_HEX[category] ?? CATEGORY_HEX.language!
  const hasDue = dueCount > 0

  return (
    <article
      className={cm.cn(
        cm.sp('p', 6),
        cm.accentCard({ tone: 'custom' }),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 20),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('shadow'),
      )}
      style={{ ['--mol-accent' as string]: accent }}
      data-mol-id={`deck-${id}`}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'start', justify: 'between', gap: 'md' }),
          cm.sp('mb', 4),
        )}
      >
        <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 2))}>
            <span
              aria-hidden="true"
              className={cm.cn(cm.h(2), cm.w(2), cm.cornerRadius('full'), cm.flexShrink(0))}
              style={{ backgroundColor: accent }}
            />
            <span className={cm.accentCardLabel({ tone: 'custom' })}>
              {t(`deckProgressCard.category.${category}`, {}, { defaultValue: category })}
            </span>
          </div>
          <h3
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('lg'),
              cm.lineHeight('tight'),
              cm.fontWeight('extrabold'),
              cm.textTruncate,
            )}
          >
            {name}
          </h3>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 1),
              cm.textColor('on-surface-variant'),
              cm.lineClamp(1),
            )}
          >
            {description}
          </p>
        </div>
        <Link
          to={hasDue ? `/study/${id}` : `/decks/${id}`}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('bold'),
            cm.cornerRadius('xl'),
            cm.textSize('xs'),
            cm.whiteSpace('nowrap'),
            cm.flexShrink(0),
            cm.transition('colors'),
            hasDue
              ? cm.cn(
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-fixed-dim'),
                )
              : cm.cn(
                  cm.bgColor('surface-container-low'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                ),
          )}
          data-mol-id={`deck-cta-${id}`}
        >
          {hasDue
            ? t(
                'deckProgressCard.studyCta',
                { count: dueCount },
                { defaultValue: 'Study {{count}}' },
              )
            : t('common.open', {}, { defaultValue: 'Open' })}
        </Link>
      </div>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('mb', 3),
          cm.flexWrap('wrap'),
        )}
      >
        <Pill
          labelKey="deckProgressCard.due"
          labelDefault="Due"
          value={dueCount}
          tone={dueCount > 0 ? 'warning' : 'muted'}
        />
        <Pill labelKey="deckProgressCard.new" labelDefault="New" value={newCount} tone="info" />
        <Pill
          labelKey="deckProgressCard.retention"
          labelDefault="Retention"
          value={`${Math.round(retentionRate * 100)}%`}
          tone="success"
        />
        <span
          className={cm.cn(
            cm.sp('ml', 'auto'),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'deckProgressCard.cardCount',
            { count: cardCount },
            { defaultValue: '{{count}} cards' },
          )}
        </span>
      </div>

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.display('flex'),
          cm.h(2),
          cm.w('full'),
          cm.overflow('hidden'),
          cm.cornerRadius('full'),
          cm.bgColor('surface-container-highest'),
        )}
      >
        {masteredPct > 0 && (
          <div
            className={cm.cn(
              cm.h('full'),
              cm.bgColor('success'),
              cm.transition('all'),
              cm.duration(500),
            )}
            style={{ width: `${masteredPct}%` }}
            title={t(
              'deckProgressCard.masteredTooltip',
              { count: masteredCount },
              { defaultValue: '{{count}} mastered' },
            )}
          />
        )}
        {duePct > 0 && (
          <div
            className={cm.cn(
              cm.h('full'),
              cm.bgColor('warning'),
              cm.transition('all'),
              cm.duration(500),
            )}
            style={{ width: `${duePct}%` }}
          />
        )}
        {newPct > 0 && (
          <div
            className={cm.cn(
              cm.h('full'),
              cm.bgColor('info'),
              cm.transition('all'),
              cm.duration(500),
            )}
            style={{ width: `${newPct}%` }}
          />
        )}
      </div>
    </article>
  )
}

function Pill({
  labelKey,
  labelDefault,
  value,
  tone,
}: {
  labelKey: string
  labelDefault: string
  value: string | number
  tone: 'warning' | 'info' | 'success' | 'muted'
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const toneClass: Record<typeof tone, string> = {
    warning: cm.cn(cm.bgColor('warning-container', 50), cm.textColor('on-warning-container')),
    info: cm.cn(cm.bgColor('info-container', 50), cm.textColor('on-info-container')),
    success: cm.cn(cm.bgColor('success-container', 50), cm.textColor('on-success-container')),
    muted: cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant')),
  }
  return (
    <span
      className={cm.cn(
        cm.display('inline-flex'),
        cm.alignItems('center'),
        cm.gap(1),
        cm.cornerRadius('full'),
        cm.sp('px', 3),
        cm.sp('py', 1),
        cm.textSize({ px: 11 }),
        cm.fontWeight('bold'),
        cm.letterSpacing('wide'),
        toneClass[tone],
      )}
    >
      <span
        className={cm.cn(
          cm.textSize({ px: 9 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing({ em: 0.2 }),
          cm.opacity(80),
        )}
      >
        {t(labelKey, {}, { defaultValue: labelDefault })}
      </span>
      <span>{value}</span>
    </span>
  )
}
