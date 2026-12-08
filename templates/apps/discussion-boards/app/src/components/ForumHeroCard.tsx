/**
 * Gradient hero card — the masthead used on Landing, CategoriesList, and
 * UserProfile. Indigo-to-amber gradient with frosted-glass stat pills, a
 * decorative blurred orb, and an inline "spark" SVG that hints at a thread
 * pulse. Headline uses the 6xl extrabold tracking-tighter pattern.
 *
 * Translated from personal-finance's NetWorthCard / AccountHeaderCard
 * gradient hero treatment.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface ForumHeroStat {
  labelKey: string
  defaultLabel: string
  value: string
  hint?: string
  hintKey?: string
  defaultHint?: string
}

interface ForumHeroCardProps {
  eyebrow: string
  eyebrowKey?: string
  defaultEyebrow?: string
  title: string
  titleKey?: string
  defaultTitle?: string
  subtitle: string
  subtitleKey?: string
  defaultSubtitle?: string
  primaryCta?: { label: string; labelKey?: string; defaultLabel?: string; to: string }
  secondaryCta?: { label: string; labelKey?: string; defaultLabel?: string; to: string }
  stats?: ForumHeroStat[]
  pulse?: number[]
  variant?: 'on-light' | 'on-dark'
}

const SPARK_POINTS = (values: number[]) => {
  if (values.length === 0) return ''
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = Math.max(max - min, 1)
  return values
    .map((v, i) => {
      const x = (i / Math.max(values.length - 1, 1)) * 100
      const y = 100 - ((v - min) / span) * 80 - 10
      return `${x.toFixed(2)},${y.toFixed(2)}`
    })
    .join(' ')
}

export function ForumHeroCard({
  eyebrow,
  eyebrowKey,
  defaultEyebrow,
  title,
  titleKey,
  defaultTitle,
  subtitle,
  subtitleKey,
  defaultSubtitle,
  primaryCta,
  secondaryCta,
  stats = [],
  pulse = [12, 18, 14, 24, 31, 22, 28, 36, 30, 42, 38, 48, 44, 52],
}: ForumHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const resolvedTitle = titleKey ? t(titleKey, {}, { defaultValue: defaultTitle ?? title }) : title
  const resolvedEyebrow = eyebrowKey
    ? t(eyebrowKey, {}, { defaultValue: defaultEyebrow ?? eyebrow })
    : eyebrow
  const resolvedSubtitle = subtitleKey
    ? t(subtitleKey, {}, { defaultValue: defaultSubtitle ?? subtitle })
    : subtitle
  const points = SPARK_POINTS(pulse)
  return (
    <section
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 10),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.textColor('white'),
        cm.cornerRadius({ rem: 2 }),
        cm.minH({ px: 340 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientVia('primary-dark'),
        cm.gradientTo({ var: '--color-hero-gradient-end' }),
        cm.shadow({ x: 0, y: 24, blur: 60, spread: -20, color: { var: '--color-shadow-hero' } }),
      )}
    >
      <div
        aria-hidden
        className={cm.cn(
          cm.roundedFull,
          cm.w(64),
          cm.h(64),
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('top', -20),
          cm.bgColor('secondary', 30),
          cm.blur('3xl'),
        )}
      />
      <div
        aria-hidden
        className={cm.cn(
          cm.roundedFull,
          cm.w(64),
          cm.h(64),
          cm.position('absolute'),
          cm.offset('left', -24),
          cm.offset('bottom', -24),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
        )}
      />
      <svg
        aria-hidden
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0, 'x'),
          cm.offset('bottom', 0),
          cm.h(32),
          cm.w('full'),
          cm.opacity(30),
        )}
      >
        <defs>
          <linearGradient id="forumHeroPulse" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(255,255,255,0.55)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
        </defs>
        <polyline
          points={points}
          fill="none"
          stroke="rgba(255,255,255,0.95)"
          strokeWidth="0.6"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <polygon points={`0,100 ${points} 100,100`} fill="url(#forumHeroPulse)" stroke="none" />
      </svg>

      <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.stack(4))}>
        <span
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.fontWeight('bold'),
            cm.roundedFull,
            cm.alignSelf('start'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.3 }),
            cm.bgColor('surface', 20),
            cm.backdropBlur('md'),
          )}
        >
          {resolvedEyebrow}
        </span>
        <h1
          className={cm.cn(
            cm.textSize('5xl'),
            cm.when({ from: 'md' }).textSize('6xl'),
            cm.when({ from: 'lg' }).textSize('7xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.lineHeight({ ratio: 0.95 }),
          )}
        >
          {resolvedTitle}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('lg'),
            cm.maxW('xl'),
            cm.textColor('white', 85),
            cm.lineHeight('relaxed'),
          )}
        >
          {resolvedSubtitle}
        </p>
      </div>

      <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.stack(6), cm.sp('mt', 8))}>
        {stats.length > 0 && (
          <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'lg' }), cm.alignItems('stretch'))}>
            {stats.map((s) => (
              <div
                key={s.labelKey}
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 4),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface', 15),
                  cm.backdropBlur('md'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 20),
                  cm.minW({ px: 160 }),
                )}
              >
                <p
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.25 }),
                    cm.textColor('white', 75),
                  )}
                >
                  {t(s.labelKey, {}, { defaultValue: s.defaultLabel })}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                    cm.letterSpacing('tight'),
                  )}
                >
                  {s.value}
                </p>
                {(s.hintKey || s.hint) && (
                  <p
                    className={cm.cn(cm.textSize('xs'), cm.textColor('white', 70), cm.sp('mt', 1))}
                  >
                    {s.hintKey
                      ? t(s.hintKey, {}, { defaultValue: s.defaultHint ?? s.hint ?? '' })
                      : s.hint}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
        {(primaryCta || secondaryCta) && (
          <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'sm' }))}>
            {primaryCta && (
              <Link
                to={primaryCta.to}
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.roundedFull,
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.bgColor('surface'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('surface', 90),
                  cm.transition('colors'),
                  cm.shadow('lg'),
                  cm.shadowColor('primary', 20),
                )}
              >
                {primaryCta.labelKey
                  ? t(
                      primaryCta.labelKey,
                      {},
                      { defaultValue: primaryCta.defaultLabel ?? primaryCta.label },
                    )
                  : primaryCta.label}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden>
                  arrow_forward
                </span>
              </Link>
            )}
            {secondaryCta && (
              <Link
                to={secondaryCta.to}
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.roundedFull,
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.bgColor('surface', 10),
                  cm.when({ on: 'hover' }).bgColor('surface', 20),
                  cm.textColor('white'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 30),
                  cm.backdropBlur('md'),
                  cm.transition('colors'),
                )}
              >
                {secondaryCta.labelKey
                  ? t(
                      secondaryCta.labelKey,
                      {},
                      { defaultValue: secondaryCta.defaultLabel ?? secondaryCta.label },
                    )
                  : secondaryCta.label}
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

export default ForumHeroCard
