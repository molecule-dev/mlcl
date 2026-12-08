/**
 * Snagr auth shell — catalog §13.3 decorated-card pattern with a brand
 * panel on the left (gradient + decorative orbs + animated "live deals"
 * status pill + sample TotalSavingsHero card) and the form pane on the
 * right (centered max-w card with a brand mark + headline/subhead slot
 * + form children + footer link).
 *
 * Translated from crm/helpdesk-style decorated-card auth (catalog §13.3),
 * brand panel re-skinned with the Snagr orange gradient + decorative
 * primary-container/secondary-container blurred orbs.
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { TotalSavingsHero } from './TotalSavingsHero.js'

export interface SnagrAuthShellProps {
  /** Form-pane heading, e.g. "Welcome back, deal hunter!". */
  heading: string
  /** Subheading under the form heading. */
  subheading: string
  /** Form fields + submit button. */
  children: ReactNode
  /** Bottom-of-card footer (e.g. "New here? Create an account"). */
  footer: ReactNode
}

export function SnagrAuthShell({ heading, subheading, children, footer }: SnagrAuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      data-mol-id="auth-shell"
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.sp('p', 4),
        cm.gradientDirection('br'),
        cm.gradientFrom('surface-container-low'),
        cm.gradientVia('surface'),
        cm.gradientTo('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.when({ from: 'md' }).sp('p', 8),
      )}
    >
      <main
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.maxW('xl'),
          cm.w('full'),
          cm.when({ from: 'lg' }).flexDirection('row'),
          cm.maxW('screen-xl'),
          cm.cornerRadius({ rem: 2 }),
          cm.overflow('hidden'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('xl'),
          cm.shadowColor('primary', 5),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <aside
          className={cm.cn(
            cm.flex({ direction: 'col', justify: 'between' }),
            cm.sp('p', 12),
            cm.display('hidden'),
            cm.when({ from: 'lg' }).display('flex'),
            cm.when({ from: 'lg' }).w('1/2'),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.textColor('on-primary'),
          )}
        >
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', -24),
              cm.offset('right', -24),
              cm.h(96),
              cm.w(96),
              cm.cornerRadius('full'),
              cm.bgColor('secondary', 30),
              cm.blur('3xl'),
              cm.pointerEvents('none'),
            )}
          />
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', '1/4'),
              cm.offset('left', -12),
              cm.h(64),
              cm.w(64),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 15),
              cm.blur('3xl'),
              cm.pointerEvents('none'),
            )}
          />

          <Link to="/" className={cm.position('relative')}>
            <BrandWordmark as="span" invert />
          </Link>

          <div
            className={cm.cn(
              cm.position('relative'),
              cm.spaceBetween(6, 'vertical'),
              cm.maxW('md'),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'xl' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.lineHeight('tight'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'snagrAuthShell.heroTitle',
                { tagline: APP_TAGLINE },
                { defaultValue: '{{tagline}}.' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-primary', 85),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'snagrAuthShell.heroSubtitle',
                {},
                {
                  defaultValue:
                    '50,000+ deals on restaurants, beauty, fitness, and online — refreshed every morning.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.cornerRadius('2xl'),
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.sp('p', 1),
                cm.ring(1),
                cm.ringColor('white', 20),
              )}
            >
              <TotalSavingsHero
                totalSavingsCents={18420}
                redeemedCount={12}
                savedCount={5}
                eyebrow={t(
                  'snagrAuthShell.previewEyebrow',
                  {},
                  { defaultValue: 'Sample dashboard' },
                )}
              />
            </div>
          </div>

          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.position('relative'),
              cm.w('fit'),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.h(2.5),
                cm.w(2.5),
                cm.cornerRadius('full'),
                cm.bgColor('secondary-container'),
                cm.animation('pulse'),
              )}
            />
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-primary', 90),
              )}
            >
              {t('snagrAuthShell.statusLive', {}, { defaultValue: '50,000+ deals live right now' })}
            </span>
          </div>
        </aside>

        <section
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.w('full'),
            cm.when({ from: 'lg' }).w('1/2'),
            cm.when({ from: 'sm' }).sp('px', 12),
            cm.bgColor('surface-container-lowest'),
          )}
        >
          <div
            className={cm.cn(cm.w('full'), cm.maxW({ px: 440 }), cm.spaceBetween(8, 'vertical'))}
          >
            <Link to="/" className={cm.hiddenFrom('lg')}>
              <BrandWordmark as="span" />
            </Link>

            <header className={cm.cn(cm.textCenter)}>
              <h1
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                  cm.lineHeight('tight'),
                )}
              >
                {heading}
              </h1>
              <p
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {subheading}
              </p>
            </header>

            {children}

            <footer
              className={cm.cn(
                cm.textCenter,
                cm.sp('pt', 2),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {footer}
            </footer>
          </div>
        </section>
      </main>
    </div>
  )
}
