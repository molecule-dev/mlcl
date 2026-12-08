/**
 * Gradient hero banner — purple gradient with frosted-glass orbs,
 * a centered headline, optional eyebrow + CTA. Used on Landing,
 * MyLearning header, InstructorDashboard welcome.
 *
 * Translated from lms's WelcomeBanner.tsx into Lectura's purple/gold
 * palette per DESIGN.md.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

export type CourseHeroBannerProps = {
  eyebrow?: string
  title: string
  subtitle?: string
  ctaLabel?: string
  ctaTo?: string
  ctaOnClick?: () => void
  ctaDisabled?: boolean
  icon?: string
}

export function CourseHeroBanner(props: CourseHeroBannerProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section
      className={cm.cn(
        cm.sp('p', 10),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-container'),
        cm.textColor('white'),
        cm.shadow({ x: 0, y: 12, blur: 32, color: { rgb: [75, 8, 201], alpha: 0.2 } }),
      )}
      data-mol-id="course-hero-banner"
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -20),
          cm.w(80),
          cm.h(80),
          cm.bgColor('surface', 10),
          cm.cornerRadius('full'),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      ></div>
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -40),
          cm.offset('left', -40),
          cm.w(96),
          cm.h(96),
          cm.bgColor('secondary-fixed', 20),
          cm.cornerRadius('full'),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
          cm.mixBlend('overlay'),
        )}
      ></div>
      <div
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center', gap: 8 }),
          cm.position('relative'),
          cm.zIndex(10),
          cm.flexWrap('wrap'),
        )}
      >
        <div className={cm.maxW('xl')}>
          {props.eyebrow && (
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.opacity(80),
                cm.sp('mb', 3),
              )}
            >
              {props.eyebrow}
            </p>
          )}
          <h1
            className={cm.cn(
              cm.sp('mb', 4),
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.when({ from: 'lg' }).textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
              cm.lineHeight({ ratio: 0.95 }),
            )}
          >
            {props.title}
          </h1>
          {props.subtitle && (
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mb', 8),
                cm.opacity(90),
                cm.lineHeight('relaxed'),
                cm.maxW('lg'),
              )}
            >
              {props.subtitle}
            </p>
          )}
          {props.ctaLabel && props.ctaOnClick && (
            <button
              type="button"
              onClick={props.ctaOnClick}
              disabled={props.ctaDisabled}
              data-mol-id="course-hero-cta"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.bgColor('surface'),
                cm.textColor('primary'),
                cm.sp('px', 7),
                cm.sp('py', 3),
                cm.cornerRadius('xl'),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.shadow('lg'),
                cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                cm.transition('transform'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {props.ctaLabel}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ rem: 1.1 }))}>
                arrow_forward
              </span>
            </button>
          )}
          {props.ctaLabel && !props.ctaOnClick && props.ctaTo && (
            <Link
              to={props.ctaTo}
              data-mol-id="course-hero-cta"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.bgColor('surface'),
                cm.textColor('primary'),
                cm.sp('px', 7),
                cm.sp('py', 3),
                cm.cornerRadius('xl'),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.shadow('lg'),
                cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                cm.transition('transform'),
              )}
            >
              {props.ctaLabel}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ rem: 1.1 }))}>
                arrow_forward
              </span>
            </Link>
          )}
        </div>
        {props.icon && (
          <div
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'lg' }).display('block'),
              cm.position('relative'),
            )}
          >
            <div
              className={cm.cn(
                cm.w(32),
                cm.h(32),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 15),
                cm.backdropBlur('md'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 64 }), cm.textColor('white'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                {props.icon}
              </span>
            </div>
            <span
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', -2),
                cm.offset('right', -2),
                cm.bgColor('secondary-container'),
                cm.textColor('on-secondary-container'),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.cornerRadius('full'),
                cm.shadow('lg'),
              )}
            >
              {t(
                'courseHeroBanner.lectura',
                { appName: APP_NAME },
                { defaultValue: '{{appName}}' },
              )}
            </span>
          </div>
        )}
      </div>
    </section>
  )
}

export default CourseHeroBanner
