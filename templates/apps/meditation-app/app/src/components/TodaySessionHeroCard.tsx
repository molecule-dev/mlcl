import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface TodaySessionHeroCardProps {
  /** Session id used to deep-link into the player. */
  sessionId: string
  /** Translated eyebrow ("Today's session", "Recommended for tonight"). */
  eyebrow: string
  /** Session headline (e.g. "Letting Go of Tension"). */
  title: string
  /** Instructor / teacher name. */
  instructor: string
  /** Duration in minutes. */
  durationMinutes: number
  /** Category label ("Sleep", "Focus", …). */
  category: string
}

/**
 * Brand hero — gradient indigo card promoting today's recommended session.
 *
 * Translated from personal-finance/NetWorthCard.tsx — same anatomy
 * (gradient-to-br + absolute decorative orbs + sparkline-equivalent SVG
 * concentric rings), retuned to Stillpoint's twilight palette, with a
 * play-pill CTA and a lotus-emoji accent in place of the trend pill.
 */
export function TodaySessionHeroCard({
  sessionId,
  eyebrow,
  title,
  instructor,
  durationMinutes,
  category,
}: TodaySessionHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 10),
        cm.minH({ px: 340 }),
        cm.when({ from: 'lg' }).columnSpan(8),
        cm.gradientDirection('br'),
        cm.gradientFrom({ var: '--color-hero-from' }),
        cm.gradientVia('primary'),
        cm.gradientTo({ var: '--color-cat-mindfulness' }),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.sp('mb', 3),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('white', 70),
          )}
        >
          {eyebrow}
        </h2>
        <p
          className={cm.cn(
            cm.textSize('4xl'),
            cm.when({ from: 'md' }).textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.lineHeight({ ratio: 1.05 }),
            cm.sp('mb', 4),
            cm.maxW('xl'),
          )}
        >
          {title}
        </p>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
              schedule
            </span>
            {t(
              'common.minutesMin',
              { minutes: durationMinutes },
              { defaultValue: '{{minutes}} min' },
            )}
          </span>
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {category}
          </span>
          {instructor ? (
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('white', 85),
                cm.fontWeight('medium'),
              )}
            >
              {t(
                'todaySessionHeroCard.with',
                { name: instructor },
                { defaultValue: 'with {{name}}' },
              )}
            </span>
          ) : null}
        </div>
      </div>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'md' }),
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('mt', 8),
          cm.flexWrap('wrap'),
        )}
      >
        <Link
          to={`/sessions/${sessionId}`}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.cornerRadius('full'),
            cm.bgColor('surface'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).bgColor('accent'),
            cm.when({ on: 'hover' }).textColor('on-accent'),
            cm.transition('colors'),
            cm.shadow('lg'),
          )}
        >
          <span
            aria-hidden="true"
            className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            play_circle
          </span>
          {t('todaySessionHeroCard.begin', {}, { defaultValue: 'Begin session' })}
        </Link>
        <Link
          to="/library"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('surface', undefined, 30),
            cm.textColor('white'),
            cm.when({ on: 'hover' }).bgColor('surface', 10),
            cm.transition('colors'),
          )}
        >
          {t('todaySessionHeroCard.browse', {}, { defaultValue: 'Browse library' })}
        </Link>
      </div>

      <svg
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('bottom', -24),
          cm.w({ px: 420 }),
          cm.h({ px: 420 }),
          cm.opacity(30),
        )}
        viewBox="0 0 100 100"
      >
        {[14, 22, 30, 38, 46].map((r) => (
          <circle
            key={r}
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke="white"
            strokeWidth="0.6"
            strokeOpacity={0.65 - r / 100}
          />
        ))}
      </svg>
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -32),
          cm.offset('bottom', -32),
          cm.w(80),
          cm.h(80),
          cm.bgColor('accent', 30),
          cm.cornerRadius('full'),
          cm.blur('3xl'),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -20),
          cm.offset('left', -10),
          cm.w(72),
          cm.h(72),
          cm.bgColor('surface', 10),
          cm.cornerRadius('full'),
          cm.blur('3xl'),
        )}
      />
    </div>
  )
}
