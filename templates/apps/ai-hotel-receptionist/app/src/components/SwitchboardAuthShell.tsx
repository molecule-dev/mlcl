/**
 * Brand shell for Switchboard auth surfaces. Two variants:
 *
 * - `panel` (default, no `aside`): the deep-ink brand panel on the left (app
 *   mark, the multilingual pitch, sample greetings) + a centered form card
 *   on the right. Signup keeps this layout.
 * - `editorial` (when `aside` is passed): the Stitch auth design — sticky
 *   portal header, 7-column form card with a brass top rule on the left,
 *   the page's proof/security rail on the right, and the slim shared footer.
 *   Used by Login / ForgotPassword / ResetPassword.
 *
 * Collapses to one column under `lg` in both variants.
 */

import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { useLegalModals } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'

interface SwitchboardAuthShellProps {
  eyebrow: string
  heading: string
  subheading: string
  children: ReactNode
  footer?: ReactNode
  /** Editorial variant: the pill tag above the form heading. */
  badge?: ReactNode
  /** Editorial variant: the right-hand proof/security rail. Its presence selects the variant. */
  aside?: ReactNode
  /** Editorial variant: trailing actions in the portal header. */
  headerAside?: ReactNode
}

/** Greetings the voice agent actually speaks — the brand panel's texture. */
const SAMPLE_GREETINGS: ReadonlyArray<{ lang: string; text: string }> = [
  { lang: 'EN', text: 'Thank you for calling — how may I help you?' },
  { lang: 'ES', text: 'Gracias por llamar — ¿en qué puedo ayudarle?' },
  { lang: 'FR', text: 'Merci de votre appel — comment puis-je vous aider ?' },
  { lang: 'DE', text: 'Danke für Ihren Anruf — wie kann ich helfen?' },
  { lang: '中文', text: '感谢来电 — 请问有什么可以帮您？' },
  { lang: '日本語', text: 'お電話ありがとうございます — ご用件をどうぞ' },
]

/** Portal header shared by the editorial variant (the auth designs' nav). */
function EditorialHeader({ headerAside }: { headerAside?: ReactNode }) {
  const cm = getClassMap()
  return (
    <header
      className={cm.cn(
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(40),
        cm.w('full'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 40),
        cm.bgColor('surface', 90),
        cm.backdropBlur('md'),
      )}
    >
      <div
        className={cm.cn(
          cm.maxW('7xl'),
          cm.mxAuto,
          cm.sp('px', 6),
          cm.when({ from: 'md' }).sp('px', 10),
          cm.h(20),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('between'),
          cm.gap(4),
        )}
      >
        {/* Brand & subtitle — the ONE shared brand component with its
            tagline eyebrow (`brand.tagline`, "Autonomous Night Telephony"). */}
        <Link
          to="/"
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(3),
            'group',
            cm.flexShrink(0),
          )}
          data-mol-id="auth-brand-home"
        >
          <BrandWordmark as="span" size="lg" withTagline />
        </Link>
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(4),
            cm.when({ from: 'md' }).gap(6),
          )}
        >
          {headerAside}
          <LanguagePicker display="icon" />
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}

/** Slim shared footer for the editorial auth designs. */
function EditorialFooter() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const links = [
    { key: 'reception', href: '/#intelligence', label: 'Autonomous Reception' },
    { key: 'pms', href: '/#integrations', label: 'PMS Integrations' },
    { key: 'acoustic', href: '/privacy', label: 'Acoustic Privacy' },
    { key: 'security', href: '/privacy', label: 'Security & Compliance' },
    { key: 'terms', href: '/terms', label: 'Terms of Service' },
    { key: 'privacy', href: '/privacy', label: 'Privacy Policy' },
  ] as const
  return (
    <footer
      className={cm.cn(
        cm.w('full'),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('outline-variant', undefined, 50),
        cm.bgColor('surface-container-low'),
        cm.sp('mt', 12),
      )}
    >
      <div
        className={cm.cn(
          cm.maxW('7xl'),
          cm.mxAuto,
          cm.sp('px', 6),
          cm.when({ from: 'md' }).sp('px', 10),
          cm.sp('py', 10),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.when({ from: 'md' }).flexDirection('row'),
          cm.alignItems('center'),
          cm.justifyContent('between'),
          cm.gap(6),
        )}
      >
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.alignItems('center'),
            cm.gap(3),
            cm.textAlign('center'),
            cm.when({ from: 'md' }).textAlign('left'),
          )}
        >
          <BrandWordmark as="span" size="md" footer />
          <span
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('inline'),
              cm.textColor('outline-variant'),
            )}
            aria-hidden="true"
          >
            |
          </span>
          <span className={cm.cn(cm.textSize({ px: 13 }), cm.textColor('on-surface-variant'))}>
            {t(
              'authShell.footerCopyright',
              {},
              {
                defaultValue:
                  '© 2025 Switchboard Technologies Inc. Autonomous hospitality intelligence for independent hoteliers. All rights reserved.',
              },
            )}
          </span>
        </div>
        <nav
          className={cm.cn(
            cm.display('flex'),
            cm.flexWrap('wrap'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.columnGap(6),
            cm.rowGap(2),
            cm.textAlign('center'),
          )}
          aria-label={t('authShell.footerNavLabel', {}, { defaultValue: 'Footer' })}
        >
          {links.map((link) => (
            <Link
              key={link.key}
              to={link.href}
              className={cm.cn(
                cm.textSize({ px: 13 }),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('secondary'),
                cm.transition('colors'),
              )}
            >
              {t(`authShell.footer.${link.key}`, {}, { defaultValue: link.label })}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  )
}

export function SwitchboardAuthShell({
  eyebrow,
  heading,
  subheading,
  children,
  footer,
  badge,
  aside,
  headerAside,
}: SwitchboardAuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { openPrivacy, openTerms, modals } = useLegalModals({ appName: APP_NAME, loadContent })

  /* ------------------------- Editorial variant ------------------------- */
  if (aside) {
    return (
      <div
        className={cm.cn(
          cm.minH('screen'),
          cm.bgColor('background'),
          cm.textColor('on-surface'),
          cm.antialiased,
          cm.display('flex'),
          cm.flexDirection('col'),
        )}
      >
        <EditorialHeader headerAside={headerAside} />

        {/* Split canvas: form card (7) + proof rail (5) */}
        <main
          className={cm.cn(
            cm.flexFactor(1),
            cm.w('full'),
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 10),
            cm.sp('py', 10),
            cm.when({ from: 'md' }).sp('py', 14),
          )}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(12),
              cm.gap(8),
              cm.when({ from: 'lg' }).gap(12),
              cm.alignItems('start'),
            )}
          >
            {/* Left: authentication card */}
            <section
              className={cm.cn(
                cm.when({ from: 'lg' }).columnSpan(7),
                cm.display('flex'),
                cm.flexDirection('col'),
              )}
            >
              <div
                className={cm.cn(
                  cm.position('relative'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 60),
                  cm.cornerRadius('xl'),
                  cm.sp('p', 8),
                  cm.when({ from: 'md' }).sp('p', 12),
                  'sb-card-shadow',
                  cm.overflow('hidden'),
                )}
              >
                {/* Brass accent rule */}
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('top', 0),
                    cm.offset('left', 0),
                    cm.offset('right', 0),
                    cm.h({ px: 3 }),
                    cm.gradientDirection('r'),
                    cm.gradientFrom('secondary'),
                    cm.gradientVia('secondary', 30),
                    cm.gradientTo('transparent'),
                  )}
                  aria-hidden="true"
                />
                <div className={cm.cn(cm.sp('mb', 8))}>
                  {badge ? <div className={cm.cn(cm.sp('mb', 3))}>{badge}</div> : null}
                  <h1
                    className={cm.cn(
                      'sb-serif',
                      cm.textSize('3xl'),
                      cm.when({ from: 'md' }).textSize('4xl'),
                      cm.letterSpacing('tight'),
                      cm.textColor('primary'),
                      cm.fontWeight('normal'),
                    )}
                  >
                    {heading}
                  </h1>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 2),
                      cm.maxW('xl'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {subheading}
                  </p>
                </div>

                {children}

                {footer ? (
                  <div className={cm.cn(cm.sp('mt', 8), cm.textSize('sm'), cm.textAlign('center'))}>
                    {footer}
                  </div>
                ) : null}

                <div
                  className={cm.cn(
                    cm.sp('mt', 6),
                    cm.flex({ align: 'center', justify: 'center', gap: 'md' }),
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <button
                    type="button"
                    onClick={openPrivacy}
                    className={cm.cn(
                      cm.sp('my', -2),
                      cm.display('inline-block'),
                      cm.sp('py', 2),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                    data-mol-id="auth-privacy-link"
                  >
                    {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
                  </button>
                  <button
                    type="button"
                    onClick={openTerms}
                    className={cm.cn(
                      cm.sp('my', -2),
                      cm.display('inline-block'),
                      cm.sp('py', 2),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                    data-mol-id="auth-terms-link"
                  >
                    {t('nav.terms', {}, { defaultValue: 'Terms' })}
                  </button>
                </div>
              </div>
            </section>

            {/* Right: page-specific proof rail */}
            <aside
              className={cm.cn(
                cm.when({ from: 'lg' }).columnSpan(5),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.gap(6),
              )}
            >
              {aside}
            </aside>
          </div>
        </main>

        <EditorialFooter />
        {modals}
      </div>
    )
  }

  /* --------------------------- Panel variant --------------------------- */
  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.display('flex'),
        cm.flexDirection('col'),
      )}
    >
      {/* Slim top header */}
      <header
        className={cm.cn(
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface', 95),
          cm.backdropBlur('md'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.mxAuto,
          )}
        >
          <Link
            to="/"
            className={cm.flex({ align: 'center', gap: 'sm' })}
            data-mol-id="auth-brand-home"
          >
            {/* The ONE shared brand component — replaces the old bold-sans
                support_agent lockup so signup matches every other surface. */}
            <BrandWordmark as="span" size="lg" />
          </Link>
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <LanguagePicker display="icon" />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Split body */}
      <div
        className={cm.cn(
          cm.flexFactor(1),
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(2),
        )}
      >
        {/* Brand panel */}
        <aside
          className={cm.cn(
            cm.position('relative'),
            cm.display('hidden'),
            cm.when({ from: 'lg' }).display('block'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary', 95),
              cm.gradientVia('primary-container', 90),
              cm.gradientTo('primary', 85),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.w(96),
              cm.h(96),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('right', -24),
              cm.offset('top', -24),
              cm.bgColor('accent', 20),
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
              cm.offset('bottom', -16),
              cm.bgColor('surface', 10),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />

          <div
            className={cm.cn(
              cm.position('relative'),
              cm.zIndex(10),
              cm.h('full'),
              cm.sp('p', 12),
              cm.flex({ direction: 'col', justify: 'between' }),
            )}
          >
            <div>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.25 }),
                  cm.textColor('tertiary'),
                )}
              >
                {t(
                  'switchboardAuthShell.brand.eyebrow',
                  {},
                  { defaultValue: 'Every call answered, in every language' },
                )}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mt', 4),
                  cm.lineHeight('tight'),
                  cm.textColor('white'),
                )}
              >
                {t(
                  'switchboardAuthShell.brand.heading',
                  {},
                  {
                    defaultValue:
                      'The AI receptionist that picks up in the caller\u2019s own language — and books the room on the same call.',
                  },
                )}
              </h2>
            </div>

            {/* Sample greetings in the agent's languages */}
            <figure
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface', 15),
                cm.backdropBlur('xl'),
                cm.cornerRadius('2xl'),
                cm.ring(1),
                cm.ringColor('white', 20),
              )}
              aria-label={t(
                'switchboardAuthShell.brand.sampleGreetingLabel',
                {},
                { defaultValue: 'Sample agent greetings' },
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), cm.textColor('tertiary'))}
                aria-hidden="true"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                graphic_eq
              </span>
              <ul className={cm.cn(cm.sp('mt', 3), cm.flex({ direction: 'col', gap: 'xs' }))}>
                {SAMPLE_GREETINGS.map((g) => (
                  <li key={g.lang} className={cm.cn(cm.textSize('sm'), cm.textColor('white', 90))}>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('tertiary'),
                      )}
                    >
                      {g.lang}
                    </span>{' '}
                    {g.text}
                  </li>
                ))}
              </ul>
            </figure>
          </div>
        </aside>

        {/* Form panel */}
        <main
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.sp('px', 6),
            cm.sp('py', 12),
          )}
        >
          <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.25 }),
                cm.textColor('primary'),
              )}
            >
              {eyebrow}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('bold'),
                cm.sp('mt', 2),
                cm.lineHeight('tight'),
              )}
            >
              {heading}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.sp('mt', 3),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {subheading}
            </p>

            <div className={cm.sp('mt', 8)}>{children}</div>

            {footer ? (
              <div className={cm.cn(cm.sp('mt', 8), cm.textSize('sm'), cm.textCenter)}>
                {footer}
              </div>
            ) : null}

            <div
              className={cm.cn(
                cm.sp('mt', 8),
                cm.flex({ align: 'center', justify: 'center', gap: 'md' }),
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <button
                type="button"
                onClick={openPrivacy}
                className={cm.cn(
                  cm.sp('my', -2),
                  cm.display('inline-block'),
                  cm.sp('py', 2),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
                data-mol-id="auth-privacy-link"
              >
                {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              </button>
              <button
                type="button"
                onClick={openTerms}
                className={cm.cn(
                  cm.sp('my', -2),
                  cm.display('inline-block'),
                  cm.sp('py', 2),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
                data-mol-id="auth-terms-link"
              >
                {t('nav.terms', {}, { defaultValue: 'Terms' })}
              </button>
            </div>
          </div>
        </main>
      </div>
      {modals}
    </div>
  )
}

/** Shared: the "Lines Operational" telephony status pill for auth headers. */
export function AuthStatusPill() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <span
      className={cm.cn(
        cm.display('hidden'),
        cm.when({ from: 'sm' }).display('inline-flex'),
        cm.alignItems('center'),
        cm.gap(2),
        cm.sp('px', 3),
        cm.sp('py', 1.5),
        cm.cornerRadius('full'),
        cm.bgColor('surface-container-low'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
      )}
    >
      <span
        className={cm.cn(cm.position('relative'), cm.display('flex'), cm.h(2), cm.w(2))}
        aria-hidden="true"
      >
        <span
          className={cm.cn(
            cm.animation('ping'),
            cm.position('absolute'),
            cm.display('inline-flex'),
            cm.h('full'),
            cm.w('full'),
            cm.cornerRadius('full'),
            cm.bgColor('tertiary-fixed-dim'),
            cm.opacity(75),
          )}
        />
        <span
          className={cm.cn(
            cm.position('relative'),
            cm.display('inline-flex'),
            cm.cornerRadius('full'),
            cm.h(2),
            cm.w(2),
            cm.bgColor('emerald-700'),
          )}
        />
      </span>
      <span
        className={cm.cn(
          cm.textSize({ px: 11 }),
          cm.fontWeight('medium'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('authShell.linesOperational', {}, { defaultValue: 'Lines Operational (99.99%)' })}
      </span>
    </span>
  )
}
