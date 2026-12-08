import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface VersalManuscriptHeroProps {
  /** Pretty date label for the eyebrow. e.g. "Wednesday · April 29". */
  dateLabel: string
  /** Title of the active manuscript or daily session. */
  manuscriptTitle: string
  /** Excerpt or last-line preview shown beneath the title. */
  manuscriptExcerpt?: string
  /** Today's word count toward the daily goal. */
  wordsToday: number
  /** Daily word goal (display only). */
  dailyGoal: number
  /** Streak in consecutive writing days (display only). */
  streakDays?: number
  /** Tag list — chapter, project, etc. */
  tags?: ReadonlyArray<string>
  /** Path the primary CTA navigates to (typically the editor). */
  ctaHref: string
}

/**
 * Versal's signature gradient hero — violet panel with Charter-Georgia
 * editorial headline, frosted-glass progress block, decorative blurred
 * orbs, and an inline streak chip.
 *
 * Translated from note-taking's VersoTodayHero (rounded-[2rem] gradient
 * + decorative orbs + frosted-glass content card). Adapted for Versal:
 * the inner card holds today's word-goal progress and a "last line"
 * teaser instead of a numbered outline — the writer's analogue of a
 * dashboard balance.
 */
export function VersalManuscriptHero({
  dateLabel,
  manuscriptTitle,
  manuscriptExcerpt,
  wordsToday,
  dailyGoal,
  streakDays = 0,
  tags = [],
  ctaHref,
}: VersalManuscriptHeroProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const goal = Math.max(dailyGoal, 1)
  const progress = Math.min(100, Math.round((wordsToday / goal) * 100))
  const goalMet = wordsToday >= dailyGoal

  return (
    <section
      className={cm.cn(
        cm.sp('p', 10),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.shadow({
          x: 0,
          y: 30,
          blur: 70,
          spread: -30,
          color: { rgb: [124, 58, 237], alpha: 0.55 },
        }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientVia('primary'),
        cm.gradientTo('primary-container'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('bottom', -28),
          cm.h(80),
          cm.w(80),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 15),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -20),
          cm.offset('top', -24),
          cm.h(72),
          cm.w(72),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(6),
          cm.alignItems('center'),
        )}
      >
        <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7))}>
          <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
              )}
            >
              {t('versalManuscriptHero.todayLabel', {}, { defaultValue: 'Writing today' })}
            </span>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 75),
              )}
            >
              {dateLabel}
            </span>
            {streakDays > 0 ? (
              <span
                className={cm.cn(
                  cm.sp('ml', 'auto'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('amber-300', 30),
                  cm.backdropBlur('md'),
                  cm.textColor('amber-50'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                  aria-hidden="true"
                >
                  local_fire_department
                </span>
                {t(
                  'versalManuscriptHero.streak',
                  { count: streakDays },
                  { defaultValue: '{{count}}-day streak' },
                )}
              </span>
            ) : null}
          </div>

          <h2
            className={cm.cn(
              cm.sp('mt', 6),
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.when({ from: 'lg' }).textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 1.05 }),
            )}
            style={{
              fontFamily:
                'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
            }}
          >
            {manuscriptTitle}
          </h2>
          {manuscriptExcerpt ? (
            <p
              className={cm.cn(
                cm.sp('mt', 4),
                cm.textSize('base'),
                cm.when({ from: 'md' }).textSize('lg'),
                cm.textColor('white', 85),
                cm.maxW('xl'),
                cm.lineHeight('relaxed'),
              )}
              style={{
                fontFamily:
                  'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
              }}
            >
              {manuscriptExcerpt}
            </p>
          ) : null}

          <div
            className={cm.cn(
              cm.sp('mt', 6),
              cm.display('flex'),
              cm.flexWrap('wrap'),
              cm.alignItems('center'),
              cm.gap(3),
            )}
          >
            <Link
              to={ctaHref}
              className={cm.cn(
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.display('inline-flex'),
                cm.cornerRadius('xl'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.bgColor('surface'),
                cm.textColor('primary'),
                cm.shadow('md'),
                cm.when({ on: 'hover' }).opacity(95),
                cm.transition('opacity'),
              )}
            >
              {t('versalManuscriptHero.cta', {}, { defaultValue: 'Continue writing' })}
              <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
            {tags.length ? (
              <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(1.5))}>
                {tags.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('full'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.bgColor('surface', 15),
                      cm.textColor('white', 85),
                    )}
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(5))}>
          <div
            className={cm.cn(
              cm.cornerRadius('2xl'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.sp('p', 5),
              cm.textColor('white'),
              cm.shadow('lg'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.32 }),
                cm.textColor('white', 70),
                cm.sp('mb', 3),
              )}
            >
              {t('versalManuscriptHero.goalLabel', {}, { defaultValue: "Today's word goal" })}
            </p>
            <div className={cm.cn(cm.display('flex'), cm.alignItems('baseline'), cm.gap(2))}>
              <span
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tighter'),
                  cm.tabularNumbers,
                )}
                style={{
                  fontFamily:
                    'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
                }}
              >
                {wordsToday.toLocaleString()}
              </span>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('white', 75),
                  cm.tabularNumbers,
                )}
              >
                / {dailyGoal.toLocaleString()}
              </span>
            </div>
            <div
              className={cm.cn(
                cm.sp('mt', 4),
                cm.h(2),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 15),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(
                  cm.h('full'),
                  cm.cornerRadius('full'),
                  cm.transition('width'),
                  cm.duration(500),
                  goalMet ? cm.bgColor('emerald-300') : cm.bgColor('surface'),
                )}
                style={{ width: `${progress}%` }}
                aria-hidden="true"
              />
            </div>
            <div
              className={cm.cn(
                cm.sp('mt', 4),
                cm.sp('pt', 4),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('surface', undefined, 15),
                cm.display('grid'),
                cm.gridColumns(3),
                cm.gap(3),
                cm.textSize({ px: 11 }),
                cm.fontWeight('semibold'),
              )}
            >
              <div>
                <p
                  className={cm.cn(
                    cm.textColor('white', 60),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textSize({ px: 9 }),
                    cm.fontWeight('black'),
                  )}
                >
                  {t('nav.progress', {}, { defaultValue: 'Progress' })}
                </p>
                <p
                  className={cm.cn(
                    cm.sp('mt', 0.5),
                    cm.textSize('base'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                  )}
                >
                  {progress}%
                </p>
              </div>
              <div>
                <p
                  className={cm.cn(
                    cm.textColor('white', 60),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textSize({ px: 9 }),
                    cm.fontWeight('black'),
                  )}
                >
                  {t('versalManuscriptHero.kpi.streak', {}, { defaultValue: 'Streak' })}
                </p>
                <p
                  className={cm.cn(
                    cm.sp('mt', 0.5),
                    cm.textSize('base'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                  )}
                >
                  {streakDays} d
                </p>
              </div>
              <div>
                <p
                  className={cm.cn(
                    cm.textColor('white', 60),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textSize({ px: 9 }),
                    cm.fontWeight('black'),
                  )}
                >
                  {t('nav.status', {}, { defaultValue: 'Status' })}
                </p>
                <p
                  className={cm.cn(
                    cm.sp('mt', 0.5),
                    cm.textSize('base'),
                    cm.fontWeight('extrabold'),
                  )}
                >
                  {goalMet
                    ? t('versalManuscriptHero.met', {}, { defaultValue: 'Met' })
                    : t('versalManuscriptHero.inProgress', {}, { defaultValue: 'On track' })}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default VersalManuscriptHero
