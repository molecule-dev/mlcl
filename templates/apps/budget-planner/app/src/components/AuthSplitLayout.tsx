/**
 * Coffer auth split — brand panel on the left (primary-violet gradient,
 * envelope-glyph orbs, app mark, sample-card peek) + form canvas on the right
 * (centered card with brand header, slot for form, OAuth row, footer).
 *
 * Implements §13.3 Decorated-Card with Brand Panel from
 * POLISHED-PATTERN-CATALOG.md. Brand panel decoration mirrors §13.4
 * "corner orb" recipe — three concentric blurred circles in white/15-20%.
 *
 * Used by Login / Signup / ForgotPassword / ResetPassword.
 */

import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

interface AuthSplitLayoutProps {
  heading: string
  subheading?: string
  children: ReactNode
  footer?: ReactNode
  showSamplePeek?: boolean
}

export function AuthSplitLayout({
  heading,
  subheading,
  children,
  footer,
  showSamplePeek = true,
}: AuthSplitLayoutProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.when({ from: 'md' }).flexDirection('row'),
      )}
    >
      {/* Left: Brand panel */}
      <aside
        className={cm.cn(
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('flex'),
          cm.when({ from: 'md' }).w('1/2'),
          cm.when({ from: 'lg' }).w('2/5'),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientVia('primary'),
          cm.gradientTo('primary-container'),
          cm.textColor('white'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', justify: 'between' }),
            cm.sp('p', 12),
            cm.position('relative'),
            cm.zIndex(10),
            cm.w('full'),
          )}
        >
          <Link to="/" className={cm.flex({ align: 'center', gap: 'sm' })} aria-label={APP_NAME}>
            <BrandWordmark as="span" size="lg" onGradient />
          </Link>

          <div className={cm.cn(cm.spaceBetween(6, 'vertical'), cm.maxW('md'))}>
            <h2
              className={cm.cn(
                cm.fontWeight('extrabold'),
                cm.textSize('5xl'),
                cm.letterSpacing('tighter'),
                cm.lineHeight({ ratio: 0.95 }),
              )}
            >
              {t('authSplitLayout.brandHeadline', {}, { defaultValue: 'Give every dollar a job.' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('white', 85),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'authSplitLayout.brandBody',
                { appName: APP_NAME },
                {
                  defaultValue:
                    '{{appName}} is the envelope-budget app for households who plan their month before it spends them. Income in, jobs assigned, every category accounted for.',
                },
              )}
            </p>

            {showSamplePeek ? (
              <div
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.sp('mt', 6),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface', 10),
                  cm.backdropBlur('md'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 15),
                )}
                aria-hidden="true"
              >
                <div className={cm.flex({ align: 'center', justify: 'between' })}>
                  <p
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('white', 70),
                    )}
                  >
                    {t(
                      'authSplitLayout.sampleEyebrow',
                      {},
                      { defaultValue: 'April · Available to assign' },
                    )}
                  </p>
                  <span
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface', 20),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                    )}
                  >
                    {t('authSplitLayout.sampleStatus', {}, { defaultValue: 'On track' })}
                  </span>
                </div>
                <p
                  className={cm.cn(
                    cm.sp('mt', 2),
                    cm.textSize('3xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.tabularNumbers,
                  )}
                >
                  $72.00
                </p>
                <div className={cm.cn(cm.sp('mt', 4), cm.spaceBetween(2, 'vertical'))}>
                  <SampleEnvelope
                    label={t('authSplitLayout.sampleGroceries', {}, { defaultValue: 'Groceries' })}
                    pct={80}
                  />
                  <SampleEnvelope
                    label={t('authSplitLayout.sampleDining', {}, { defaultValue: 'Dining' })}
                    pct={130}
                    over
                  />
                  <SampleEnvelope
                    label={t(
                      'authSplitLayout.sampleSavings',
                      {},
                      { defaultValue: 'Emergency fund' },
                    )}
                    pct={100}
                  />
                </div>
              </div>
            ) : null}
          </div>

          <p className={cm.cn(cm.textSize('xs'), cm.textColor('white', 60))}>{APP_TAGLINE}</p>
        </div>

        {/* Decorative orbs (§13.4 corner-orb variant) */}
        <span
          className={cm.cn(
            cm.w(80),
            cm.h(80),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('right', -32),
            cm.offset('bottom', -32),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
          aria-hidden="true"
        />
        <span
          className={cm.cn(
            cm.w(20),
            cm.h(20),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('right', 12),
            cm.offset('top', 12),
            cm.bgColor('surface', 15),
            cm.blur('xl'),
            cm.pointerEvents('none'),
          )}
          aria-hidden="true"
        />
        <span
          className={cm.cn(
            cm.w(16),
            cm.h(16),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('left', 12),
            cm.offset('bottom', '1/3'),
            cm.bgColor('surface', 10),
            cm.blur('2xl'),
            cm.pointerEvents('none'),
          )}
          aria-hidden="true"
        />
      </aside>

      {/* Right: Form canvas */}
      <main
        className={cm.cn(
          cm.flex({ direction: 'col', justify: 'center', align: 'center' }),
          cm.sp('p', 6),
          cm.flexFactor(1),
          cm.bgColor('surface'),
          cm.position('relative'),
        )}
      >
        {/* Mobile brand mark fallback */}
        <Link
          to="/"
          className={cm.cn(
            cm.hiddenFrom('md'),
            cm.sp('mb', 8),
            cm.flex({ align: 'center', gap: 'sm' }),
          )}
        >
          <BrandWordmark as="span" size="lg" />
        </Link>

        <div className={cm.cn(cm.w('full'), cm.maxW({ px: 440 }), cm.spaceBetween(7, 'vertical'))}>
          <header className={cm.stack(2)}>
            <h1
              className={cm.cn(
                cm.fontWeight('extrabold'),
                cm.textSize('3xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.lineHeight('tight'),
              )}
            >
              {heading}
            </h1>
            {subheading ? (
              <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
                {subheading}
              </p>
            ) : null}
          </header>

          {children}

          {footer ? (
            <div className={cm.cn(cm.sp('pt', 2), cm.textAlign('center'))}>{footer}</div>
          ) : null}
        </div>
      </main>
    </div>
  )
}

function SampleEnvelope({ label, pct, over }: { label: string; pct: number; over?: boolean }) {
  const cm = getClassMap()
  return (
    <div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.textSize('xs'),
          cm.textColor('white', 85),
        )}
      >
        <span>{label}</span>
        <span className={cm.tabularNumbers}>{pct}%</span>
      </div>
      <div
        className={cm.cn(
          cm.h(1.5),
          cm.sp('mt', 1),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 15),
          cm.overflow('hidden'),
        )}
      >
        <div
          className={cm.cn(
            cm.h('full'),
            cm.cornerRadius('full'),
            over ? cm.bgColor('amber-300') : cm.bgColor('surface'),
          )}
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
    </div>
  )
}
