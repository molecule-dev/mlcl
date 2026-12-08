import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface Subject {
  id: string
  title: string
  subtitle: string
  /** Material symbol icon name (e.g. "biotech", "functions"). */
  icon: string
  /** 0-100. */
  masteryPct: number
  difficulty: 'easy' | 'medium' | 'hard'
  /** Total cards / topics in this subject. */
  cardCount?: number
  /** Mastery level for the difficulty pill color (defaults to difficulty). */
  to?: string
}

const DIFFICULTY_TONES: Record<Subject['difficulty'], { bg: string; fg: string; label: string }> = {
  easy: {
    get bg() {
      return getClassMap().bgColor('success-light', 70)
    },
    get fg() {
      return getClassMap().textColor('success')
    },
    label: 'Easy',
  },
  medium: {
    get bg() {
      return getClassMap().bgColor('info-container', 40)
    },
    get fg() {
      return getClassMap().textColor('info')
    },
    label: 'Medium',
  },
  hard: {
    get bg() {
      return getClassMap().bgColor('error-container')
    },
    get fg() {
      return getClassMap().textColor('on-error-container')
    },
    label: 'Hard',
  },
}

/**
 * Subject / topic card with icon chip, title, subtitle, difficulty pill and
 * mastery progress bar with gradient fill. Designed for the
 * "Recommended Study" grid on the dashboard and the Courses page.
 */
export function SubjectCard({ subject }: { subject: Subject }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tone = DIFFICULTY_TONES[subject.difficulty]
  const pct = Math.max(0, Math.min(100, subject.masteryPct))

  const inner = (
    <article
      className={cm.cn(
        cm.sp('p', 6),
        cm.flex({ direction: 'col', justify: 'between' }),
        'group',
        cm.position('relative'),
        cm.h('full'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 1.5 }),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 20),
        cm.bgColor('surface-container-lowest'),
        cm.transition('shadow'),
        'hover:shadow-ambient',
      )}
      data-mol-id={`subject-card-${subject.id}`}
    >
      <div className={cm.cn(cm.flex({ align: 'start', justify: 'between' }), cm.sp('mb', 6))}>
        <div
          className={cm.cn(
            cm.w(12),
            cm.h(12),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-low'),
            cm.shadow('sm'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.textSize('2xl'))}
            aria-hidden="true"
          >
            {subject.icon}
          </span>
        </div>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.sp('px', 2),
            cm.sp('py', 1),
            cm.roundedFull,
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            tone.bg,
            tone.fg,
          )}
        >
          {t(`subjectCard.difficulty.${subject.difficulty}`, {}, { defaultValue: tone.label })}
        </span>
      </div>

      <div className={cm.sp('mb', 4)}>
        <h4 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.textColor('on-surface'))}>
          {subject.title}
        </h4>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            'serif-text',
            cm.sp('mt', 1),
            cm.textColor('on-surface-variant'),
            cm.lineClamp(2),
          )}
        >
          {subject.subtitle}
        </p>
      </div>

      <div>
        <div
          className={cm.cn(
            cm.flex({ justify: 'between' }),
            cm.textSize('xs'),
            cm.sp('mb', 2),
            cm.fontWeight('medium'),
          )}
        >
          <span className={cm.textColor('on-surface-variant')}>
            {t('subjectCard.mastery', {}, { defaultValue: 'Mastery' })}
          </span>
          <span
            className={cm.cn(cm.fontWeight('bold'), cm.textColor('primary'), cm.tabularNumbers)}
          >
            {pct}%
          </span>
        </div>
        <div
          className={cm.cn(
            cm.h(2),
            cm.w('full'),
            cm.overflow('hidden'),
            cm.cornerRadius('full'),
            cm.bgColor('surface-container-highest'),
          )}
        >
          <div
            className={cm.cn(
              cm.h('full'),
              cm.cornerRadius('full'),
              cm.gradientDirection('r'),
              cm.gradientFrom('primary'),
              cm.gradientTo('inverse-primary'),
              cm.transition('all'),
              cm.duration(700),
              cm.ease('out'),
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
        {subject.cardCount != null ? (
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mt', 2),
              cm.textColor('on-surface-variant', 70),
            )}
          >
            {t(
              'subjectCard.cardCount',
              { count: subject.cardCount },
              { defaultValue: '{{count}} cards' },
            )}
          </p>
        ) : null}
      </div>
    </article>
  )

  return subject.to ? <Link to={subject.to}>{inner}</Link> : inner
}
