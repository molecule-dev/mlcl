import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface CampaignHeroBannerProps {
  eyebrow?: string
  heading: string
  subheading?: string
  primaryCta?: { to: string; label: string }
  secondaryCta?: { to: string; label: string }
  /** When true, renders shorter hero (320px) for inner pages. */
  size?: 'landing' | 'inner'
}

/**
 * Dark navy → cyan gradient hero — DESIGN.md "Campaign Hero" treatment
 * with extrabold display heading, decorative blurred orbs, and dual
 * CTAs. Used on Landing and (compact variant) on CampaignDetail header.
 */
export function CampaignHeroBanner({
  eyebrow,
  heading,
  subheading,
  primaryCta,
  secondaryCta,
  size = 'landing',
}: CampaignHeroBannerProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const heightClass = size === 'landing' ? cm.minH({ px: 480 }) : cm.minH({ px: 280 })

  return (
    // A `<section>`, not `<header>` — the shell top bar is the page's only
    // banner; a second `<header>` reads as a duplicated app bar.
    <section
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('px', 6),
        cm.position('relative'),
        cm.w('full'),
        cm.overflow('hidden'),
        cm.textAlign('center'),
        cm.textColor('white'),
        heightClass,
      )}
      style={{
        background:
          'linear-gradient(135deg, var(--color-secondary) 0%, var(--color-primary-deep) 100%)',
      }}
    >
      <div
        className={cm.cn(
          cm.w(80),
          cm.h(80),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -20),
          cm.bgColor('primary', 30),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.w(64),
          cm.h(64),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('left', -16),
          cm.offset('top', '1/4'),
          cm.bgColor('accent', 20),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />

      <div className={cm.cn(cm.mxAuto, cm.position('relative'), cm.zIndex(10), cm.maxW('3xl'))}>
        {eyebrow && (
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.sp('mb', 4),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 70),
            )}
          >
            {eyebrow}
          </p>
        )}
        <h1
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.sp('mb', 4),
            cm.textSize('5xl'),
            cm.when({ from: 'md' }).textSize('6xl'),
            cm.when({ from: 'lg' }).textSize('7xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.lineHeight({ ratio: 0.95 }),
          )}
        >
          {heading}
        </h1>
        {subheading && (
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('medium'),
              cm.sp('mt', 6),
              cm.maxW('2xl'),
              cm.mxAuto,
              cm.textColor('white', 80),
            )}
          >
            {subheading}
          </p>
        )}
        {(primaryCta || secondaryCta) && (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'md' }),
              cm.sp('mt', 10),
              cm.flexDirection('col'),
              cm.when({ from: 'sm' }).flexDirection('row'),
            )}
          >
            {primaryCta && (
              <Link
                to={primaryCta.to}
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary'),
                  cm.textColor('white'),
                  cm.shadow('lg'),
                  cm.when({ on: 'hover' }).shadow('xl'),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                )}
                data-mol-id="hero-cta-primary"
              >
                {primaryCta.label}
              </Link>
            )}
            {secondaryCta && (
              <Link
                to={secondaryCta.to}
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface', 10),
                  cm.textColor('white'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 20),
                  cm.backdropBlur(),
                  cm.when({ on: 'hover' }).bgColor('surface', 20),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                )}
                data-mol-id="hero-cta-secondary"
              >
                {secondaryCta.label}
              </Link>
            )}
          </div>
        )}
        {!primaryCta && !secondaryCta && (
          <p className={cm.cn(cm.sp('mt', 6), cm.textSize('xs'), cm.srOnly)}>
            {t('campaignHero.placeholder', {}, { defaultValue: 'Crowdfunding hero' })}
          </p>
        )}
      </div>
    </section>
  )
}

export default CampaignHeroBanner
