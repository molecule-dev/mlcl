import { Link } from 'react-router'

import { AuthShellCardColumn, AuthShellPanel } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { loadContent } from '../config.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'

/**
 * Decorated-card auth shell — catalog §13.3 (brand panel + centered card).
 * Left brand panel (~55%) is an indigo→amber gradient with corner orbs,
 * frosted-glass tagline pill, and a sample knowledge card overlay so
 * logged-out visitors see what the app looks like inside. Right form panel
 * (~45%) hosts the per-page form. Top header band carries the brand mark
 * + theme toggle; bottom footer band carries the brand-reinforcing legal
 * row.
 *
 * Translated from crm/LoginCard + helpdesk-ticketing/LoginCard — same
 * anatomy (header → split → footer) recoloured to Cairn's indigo+amber
 * palette and editorial type.
 */

export interface AuthShellProps {
  eyebrow?: string
  heading: string
  subheading?: string
  children: React.ReactNode
  /** Optional link rendered below the form (e.g. "Already have an account?"). */
  meta?: React.ReactNode
}

export function AuthShell({ eyebrow, heading, subheading, children, meta }: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('surface-container-lowest'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.h(16),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <Link to="/" className={cm.flex({ align: 'center', gap: 'sm' })}>
          <BrandWordmark as="span" size="md" />
        </Link>
        <ThemeToggle />
      </header>

      <main
        className={cm.cn(
          cm.display('grid'),
          cm.flexFactor(1),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridTemplate([{ percent: 55 }, { percent: 45 }]),
        )}
      >
        {/* Brand panel */}
        <AuthShellPanel
          className={cm.cn(
            cm.sp('p', 10),
            cm.flex({ direction: 'col', justify: 'between' }),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientVia('primary'),
            cm.gradientTo('secondary'),
            cm.textColor('white'),
          )}
        >
          <div
            className={cm.cn(
              cm.pointerEvents('none'),
              cm.position('absolute'),
              cm.offset('right', -32),
              cm.offset('top', -40),
              cm.h(96),
              cm.w(96),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 15),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.pointerEvents('none'),
              cm.position('absolute'),
              cm.offset('bottom', -40),
              cm.offset('left', -24),
              cm.h({ rem: 28 }),
              cm.w({ rem: 28 }),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 10),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />

          <div className={cm.stack(4)}>
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.display('inline-block'),
                cm.w('fit'),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t(
                'authShell.eyebrow',
                { appName: APP_NAME },
                { defaultValue: 'Knowledge base · {{appName}}' },
              )}
            </span>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.05 }),
              )}
            >
              {APP_TAGLINE}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('white', 85),
                cm.maxW('md'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'authShell.brandBlurb',
                {},
                {
                  defaultValue:
                    'A calm, editorial wiki for teams that read deeply. Versioned pages, AI summaries, and a page tree that finally feels like furniture.',
                },
              )}
            </p>
          </div>

          {/* Sample knowledge card overlay */}
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(3),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.textColor('white'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 20),
            )}
          >
            <div className={cm.flex({ align: 'center', gap: 'sm' })}>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.h(8),
                  cm.w(8),
                  cm.cornerRadius('md'),
                  cm.bgColor('surface', 15),
                )}
                aria-hidden="true"
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                  description
                </span>
              </span>
              <div className={cm.stack(0)}>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('white', 80),
                  )}
                >
                  {t(
                    'authShell.samplePageEyebrow',
                    {},
                    { defaultValue: 'Engineering · Reference' },
                  )}
                </p>
                <p className={cm.cn(cm.textSize('base'), cm.fontWeight('semibold'))}>
                  {t(
                    'authShell.samplePageTitle',
                    {},
                    { defaultValue: 'Architecture overview — 2026' },
                  )}
                </p>
              </div>
            </div>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('white', 85),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'authShell.samplePageSummary',
                {},
                {
                  defaultValue:
                    'The 2026 stack runs on a sharded Postgres cluster behind a thin GraphQL gateway. Edge cache hit-rate is 89%, cost per million dropped 38% YoY.',
                },
              )}
            </p>
            <div className={cm.flex({ align: 'center', gap: 'sm' })}>
              <span
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.sp('py', 0),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface', 25),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('status.published', {}, { defaultValue: 'Published' })}
              </span>
              <span className={cm.cn(cm.textSize('xs'), cm.textColor('white', 80))}>
                {t(
                  'authShell.sampleEdited',
                  {},
                  { defaultValue: 'Updated 2 minutes ago by Alex Lin' },
                )}
              </span>
            </div>
          </div>
        </AuthShellPanel>

        {/* Form panel */}
        <AuthShellCardColumn className={cm.cn(cm.sp('px', 8), cm.sp('py', 12))}>
          <div className={cm.cn(cm.stack(8), cm.w('full'), cm.maxW('md'))}>
            <div className={cm.stack(2)}>
              {eyebrow ? (
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('primary'),
                  )}
                >
                  {eyebrow}
                </span>
              ) : null}
              <h1
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
                style={{ fontFamily: '"Source Serif 4", Georgia, serif' }}
              >
                {heading}
              </h1>
              {subheading ? (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {subheading}
                </p>
              ) : null}
            </div>

            {children}

            {meta ? <div className={cm.cn(cm.textCenter)}>{meta}</div> : null}
          </div>
        </AuthShellCardColumn>
      </main>

      <footer
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.sp('py', 4),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.textSize('xs'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <span>
          {t('authShell.footer.copyright', { name: APP_NAME }, { defaultValue: '© {{name}}' })}
        </span>
        <div className={cm.flex({ align: 'center', gap: 'md' })}>
          <Link
            to="/"
            className={cm.cn(
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            {t('authShell.footer.home', {}, { defaultValue: 'Home' })}
          </Link>
          <LegalModalLinks
            linkClassName={cm.cn(
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
            appName={APP_NAME}
            loadContent={loadContent}
            privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
            termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
          />
          <a
            href="https://www.molecule.dev"
            target="_blank"
            rel="noopener noreferrer"
            className={cm.cn(
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            {t('authShell.footer.poweredBy', {}, { defaultValue: 'Powered by Molecule.dev' })}
          </a>
        </div>
      </footer>
    </div>
  )
}
