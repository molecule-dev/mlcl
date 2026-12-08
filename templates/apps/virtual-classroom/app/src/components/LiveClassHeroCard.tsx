import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Gradient hero card on the Dashboard — promotes the next or currently
 * live class with a "Join now" CTA. Frosted-glass live-pill, decorative
 * blurred orbs, embedded participant avatars.
 *
 * Translated from personal-finance/NetWorthCard.tsx (gradient hero shape)
 * + lms/WelcomeBanner.tsx (decorative material symbol orb).
 */
export interface LiveClassHeroCardProps {
  classId?: string
  courseTitle?: string
  classTitle?: string
  startsInMinutes?: number
  isLive?: boolean
  participantCount?: number
  instructor?: string
}

export function LiveClassHeroCard({
  classId = 'demo-room-1',
  courseTitle,
  classTitle,
  startsInMinutes = 0,
  isLive = true,
  participantCount = 24,
  instructor,
}: LiveClassHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const course =
    courseTitle ?? t('liveClassHeroCard.course', {}, { defaultValue: 'Calculus II — MTH 202' })
  const klass =
    classTitle ?? t('liveClassHeroCard.title', {}, { defaultValue: 'Lecture 14 — Vector fields' })
  const teacher =
    instructor ?? t('liveClassHeroCard.instructor', {}, { defaultValue: 'Prof. Maya Okafor' })

  return (
    <section
      className={cm.cn(
        cm.sp('p', 10),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientVia('primary-dark'),
        cm.gradientTo('tertiary'),
        cm.textColor('on-primary'),
        cm.shadow('xl'),
      )}
      data-mol-id="live-class-hero"
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('top', -24),
          cm.h(72),
          cm.w(72),
          cm.cornerRadius('full'),
          cm.bgColor('secondary', 40),
          cm.blur('3xl'),
        )}
      ></div>
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -16),
          cm.offset('bottom', -20),
          cm.h(72),
          cm.w(72),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 15),
          cm.blur('3xl'),
        )}
      ></div>
      <div
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'start', gap: 6 }),
          cm.position('relative'),
          cm.zIndex(10),
          cm.flexWrap('wrap'),
        )}
      >
        <div className={cm.cn(cm.maxW('xl'))}>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.sp('mb', 3))}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 1 }),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('bold'),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              <span
                className={cm.cn(
                  cm.h(2),
                  cm.w(2),
                  cm.cornerRadius('full'),
                  isLive
                    ? cm.cn(cm.bgColor('red-400'), cm.animation('pulse'))
                    : cm.bgColor('surface', 60),
                )}
                aria-hidden="true"
              ></span>
              {isLive
                ? t('liveClassHeroCard.live', {}, { defaultValue: 'Live now' })
                : t('status.upNext', {}, { defaultValue: 'Up next' })}
            </span>
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('semibold'),
                cm.textSize('xs'),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 15),
                cm.backdropBlur('md'),
              )}
            >
              {course}
            </span>
          </div>
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mb', 4),
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 1.05 }),
            )}
          >
            {klass}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.sp('mb', 6),
              cm.opacity(90),
              cm.lineHeight('relaxed'),
            )}
          >
            {isLive
              ? t(
                  'liveClassHeroCard.bodyLive',
                  { instructor: teacher, count: participantCount },
                  {
                    defaultValue:
                      '{{instructor}} just opened the room. {{count}} classmates are already inside — slide in before roll-call.',
                  },
                )
              : t(
                  'liveClassHeroCard.bodyUpcoming',
                  { instructor: teacher, minutes: startsInMinutes },
                  {
                    defaultValue:
                      '{{instructor}} is hosting in {{minutes}} minutes. Camera and mic check is open now.',
                  },
                )}
          </p>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }), cm.flexWrap('wrap'))}>
            <Link
              to={`/class/${classId}`}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.fontWeight('bold'),
                cm.bgColor('surface'),
                cm.textColor('primary'),
                cm.sp('px', 7),
                cm.sp('py', 3),
                cm.cornerRadius('2xl'),
                cm.textSize('sm'),
                cm.shadow('lg'),
                cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
                cm.transition('transform'),
              )}
              data-mol-id="cta-join-class"
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>video_call</span>
              {isLive
                ? t('liveClassHeroCard.joinNow', {}, { defaultValue: 'Join classroom' })
                : t('liveClassHeroCard.joinLobby', {}, { defaultValue: 'Open lobby' })}
            </Link>
            <Link
              to="/calendar"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 30),
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.when({ on: 'hover' }).bgColor('surface', 20),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>event</span>
              {t('liveClassHeroCard.viewSchedule', {}, { defaultValue: 'See full schedule' })}
            </Link>
          </div>
        </div>
        <div
          className={cm.cn(
            cm.stack(3),
            cm.minW({ px: 220 }),
            cm.display('hidden'),
            cm.when({ from: 'lg' }).display('flex'),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 5),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 15),
            )}
          >
            <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.sp('mb', 3))}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }), cm.opacity(90))}>
                group
              </span>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.opacity(90),
                )}
              >
                {t('liveClassHeroCard.inRoom', {}, { defaultValue: 'In the room' })}
              </span>
            </div>
            <p
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.lineHeight('none'),
                cm.letterSpacing('tight'),
              )}
            >
              {participantCount}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.sp('mt', 3),
                cm.spaceBetween(-2, 'horizontal'),
              )}
            >
              {['Aiyana', 'Kenji', 'Priya', 'Liam'].map((name, i) => (
                <div
                  key={name}
                  className={cm.cn(
                    cm.h(8),
                    cm.w(8),
                    cm.cornerRadius('full'),
                    cm.borderWidth(2),
                    cm.borderColor('surface', undefined, 70),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('bold'),
                    i === 0 && cm.cn(cm.bgColor('secondary'), cm.textColor('on-secondary')),
                    i === 1 && cm.cn(cm.bgColor('tertiary'), cm.textColor('on-tertiary')),
                    i === 2 &&
                      cm.cn(cm.bgColor('primary-container'), cm.textColor('on-primary-container')),
                    i === 3 && cm.cn(cm.bgColor('surface'), cm.textColor('primary')),
                  )}
                >
                  {name.slice(0, 2)}
                </div>
              ))}
              <span
                className={cm.cn(
                  cm.h(8),
                  cm.w(8),
                  cm.cornerRadius('full'),
                  cm.borderWidth(2),
                  cm.borderColor('surface', undefined, 70),
                  cm.bgColor('surface', 20),
                  cm.backdropBlur('md'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                )}
              >
                +{Math.max(0, participantCount - 4)}
              </span>
            </div>
          </div>
          <div
            className={cm.cn(
              cm.sp('p', 5),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 15),
            )}
          >
            <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.sp('mb', 2))}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }), cm.opacity(90))}>
                schedule
              </span>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.opacity(90),
                )}
              >
                {isLive
                  ? t('liveClassHeroCard.elapsed', {}, { defaultValue: 'Elapsed' })
                  : t('liveClassHeroCard.startsIn', {}, { defaultValue: 'Starts in' })}
              </span>
            </div>
            <p
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.lineHeight('none'),
                cm.letterSpacing('tight'),
                cm.tabularNumbers,
              )}
            >
              {isLive
                ? t('liveClassHeroCard.elapsedValue', {}, { defaultValue: '12:08' })
                : t(
                    'common.minutesMin',
                    { minutes: startsInMinutes },
                    { defaultValue: '{{minutes}} min' },
                  )}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export default LiveClassHeroCard
