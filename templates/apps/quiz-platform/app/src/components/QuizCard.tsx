/**
 * Featured quiz card — gradient thumbnail strip, category chip, title,
 * meta row (questions / plays / duration), primary CTA. Used in Discover,
 * MyQuizzes, and the Landing page sample grid.
 *
 * Translated from lms/CourseCard.tsx (image strip + title + progress + CTA).
 * The treatment swaps the photo thumbnail for a brand gradient panel with
 * a glyph plus a difficulty pill, keeping the polished card silhouette.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type QuizCardProps = {
  id: string
  title: string
  category: string
  questions: number
  plays: number
  durationMinutes: number
  difficulty: 'easy' | 'medium' | 'hard'
  iconGlyph?: string
  hue?: 'primary' | 'tertiary' | 'amber' | 'emerald' | 'sky' | 'rose'
  authorName?: string
  authorAvatarSeed?: string
  ctaTo?: string
}

const HUE_TO_GRADIENT: Record<NonNullable<QuizCardProps['hue']>, string> = {
  get primary() {
    return getClassMap().cn(
      getClassMap().gradientFrom('primary'),
      getClassMap().gradientVia('primary'),
      getClassMap().gradientTo('tertiary'),
    )
  },
  get tertiary() {
    return getClassMap().cn(
      getClassMap().gradientFrom('tertiary'),
      getClassMap().gradientVia('primary'),
      getClassMap().gradientTo('tertiary-container'),
    )
  },
  get amber() {
    return getClassMap().cn(
      getClassMap().gradientFrom('amber-500'),
      getClassMap().gradientVia('orange-500'),
      getClassMap().gradientTo('rose-500'),
    )
  },
  get emerald() {
    return getClassMap().cn(
      getClassMap().gradientFrom('emerald-500'),
      getClassMap().gradientVia('teal-500'),
      getClassMap().gradientTo('primary'),
    )
  },
  get sky() {
    return getClassMap().cn(
      getClassMap().gradientFrom('sky-500'),
      getClassMap().gradientVia('blue-500'),
      getClassMap().gradientTo('primary'),
    )
  },
  get rose() {
    return getClassMap().cn(
      getClassMap().gradientFrom('rose-500'),
      getClassMap().gradientVia('pink-500'),
      getClassMap().gradientTo('primary'),
    )
  },
}

const DIFFICULTY_TO_LABEL: Record<QuizCardProps['difficulty'], string> = {
  easy: 'EASY',
  medium: 'MEDIUM',
  hard: 'HARD',
}

const DIFFICULTY_TO_RING: Record<QuizCardProps['difficulty'], string> = {
  get easy() {
    return getClassMap().bgColor('emerald-500')
  },
  get medium() {
    return getClassMap().bgColor('amber-500')
  },
  get hard() {
    return getClassMap().bgColor('rose-500')
  },
}

export function QuizCard({
  id,
  title,
  category,
  questions,
  plays,
  durationMinutes,
  difficulty,
  iconGlyph = 'quiz',
  hue = 'primary',
  authorName,
  authorAvatarSeed,
  ctaTo,
}: QuizCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const target = ctaTo ?? `/quiz/${id}`

  return (
    <article
      className={cm.cn(
        'group',
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('3xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        cm.overflow('hidden'),
        cm.transition('all'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('xl'),
      )}
    >
      <div
        className={cm.cn(
          cm.h(36),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.gradientDirection('br'),
          HUE_TO_GRADIENT[hue],
        )}
      >
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.position('absolute'),
            cm.offset('right', -6),
            cm.offset('bottom', -8),
            cm.textColor('white', 20),
            cm.textSize({ px: 160 }),
            cm.rotate(-12),
            cm.userSelect('none'),
          )}
          aria-hidden="true"
        >
          {iconGlyph}
        </span>
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -12),
            cm.offset('top', -12),
            cm.w(40),
            cm.h(40),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 20),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <span
          className={cm.cn(
            cm.flex({ align: 'center', gap: 1 }),
            cm.position('absolute'),
            cm.offset('top', 3),
            cm.offset('left', 3),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 25),
            cm.backdropBlur('md'),
            cm.textColor('white'),
          )}
        >
          <span
            className={cm.cn(
              cm.w(1.5),
              cm.h(1.5),
              cm.cornerRadius('full'),
              DIFFICULTY_TO_RING[difficulty],
            )}
          />
          {t(
            `quizCard.difficulty.${difficulty}`,
            {},
            { defaultValue: DIFFICULTY_TO_LABEL[difficulty] },
          )}
        </span>
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', 3),
            cm.offset('right', 3),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize({ px: 10 }),
            cm.fontWeight('bold'),
            cm.cornerRadius('full'),
            cm.bgColor('foreground', 30),
            cm.textColor('white'),
            cm.backdropBlur('md'),
          )}
        >
          {t('quizCard.questionCount', { count: questions }, { defaultValue: '{{count}} Qs' })}
        </span>
      </div>
      <div className={cm.sp('p', 6)}>
        <span
          className={cm.cn(
            cm.display('inline-block'),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize({ px: 10 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.cornerRadius('full'),
            cm.bgColor('primary-container', 40),
            cm.textColor('primary'),
            cm.sp('mb', 3),
          )}
        >
          {category}
        </span>
        <h3
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('lg'),
            cm.sp('mb', 4),
            cm.lineHeight('snug'),
            cm.letterSpacing('tight'),
          )}
        >
          {title}
        </h3>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('mb', 5),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span className={cm.cn(cm.flex({ align: 'center', gap: 1 }))}>
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
              groups
            </span>
            {t(
              'quizCard.plays',
              { count: plays.toLocaleString() },
              { defaultValue: '{{count}} plays' },
            )}
          </span>
          <span className={cm.cn(cm.flex({ align: 'center', gap: 1 }))}>
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
              timer
            </span>
            {t(
              'common.minutesMin',
              { minutes: durationMinutes },
              { defaultValue: '{{minutes}} min' },
            )}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 3, wrap: 'wrap' }),
            cm.rowGap(2),
          )}
        >
          {authorName ? (
            <span
              className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.minW(0), cm.maxW('full'))}
            >
              <img
                src={`https://picsum.photos/seed/${authorAvatarSeed ?? id}/64/64`}
                alt=""
                className={cm.cn(
                  cm.w(7),
                  cm.h(7),
                  cm.cornerRadius('full'),
                  cm.objectFit('cover'),
                  cm.ring(2),
                  cm.ringColor('surface-container-lowest'),
                  cm.flexShrink(0),
                )}
              />
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface-variant'),
                  cm.textTruncate,
                )}
              >
                {authorName}
              </span>
            </span>
          ) : (
            <span />
          )}
          <Link
            to={target}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 1 }),
              cm.flexShrink(0),
              cm.sp('ml', 'auto'),
              cm.whiteSpace('nowrap'),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('xl'),
              cm.gradientDirection('r'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.textColor('white'),
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.shadow('md'),
              cm.shadowColor('primary', 20),
              cm.transition('transform'),
              cm.when({ group: 'hover' }).translateX(0.5),
            )}
            data-mol-id={`btn-quiz-${id}`}
          >
            {t('common.play', {}, { defaultValue: 'Play' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </div>
    </article>
  )
}

export default QuizCard
