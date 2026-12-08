import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { AuthShellCardColumn, AuthShellPanel } from '@molecule/app-auth-shell-react'
import { useLegalModals } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { loadContent } from '../config.js'
import { BrandWordmark } from './BrandWordmark.js'

/**
 * §13.3 split-panel auth shell — rose/plum gradient brand panel on
 * the left with a wedding-invitation "save the date" preview, branded
 * form card on the right. Layout collapses to a single column under
 * `lg`.
 *
 * Follows the fleet auth-shell pattern (donor: event-ticketing's
 * ticket-stub showcase) restyled for Everly's rose/plum invitation
 * palette.
 */
interface AuthShellProps {
  eyebrow: string
  heading: string
  subtext: string
  children: ReactNode
  bottomLinkLabel: string
  bottomLinkText: string
  bottomLinkTo: string
}

/** The design's four studio pillars, shown on the brand panel of every
 *  auth view. */
const STUDIO_PILLARS = [
  {
    key: 'guests',
    icon: 'group',
    defaultLabel: 'Interactive Guest & RSVP Studio',
  },
  {
    key: 'seating',
    icon: 'table_restaurant',
    defaultLabel: 'Drag-and-Drop Seating Studio',
  },
  {
    key: 'vendors',
    icon: 'storefront',
    defaultLabel: 'Collaborative Vendor & Master Timeline',
  },
  {
    key: 'budget',
    icon: 'savings',
    defaultLabel: 'Calm Budget & Milestone Vault',
  },
] as const

export function AuthShell({
  eyebrow,
  heading,
  subtext,
  children,
  bottomLinkLabel,
  bottomLinkText,
  bottomLinkTo,
}: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { openPrivacy, openTerms, modals } = useLegalModals({ appName: APP_NAME, loadContent })
  return (
    <div
      className={cm.cn(cm.minH('screen'), cm.flex({}), cm.bgColor('background'), cm.antialiased)}
    >
      {/* Brand panel */}
      <AuthShellPanel
        className={cm.cn(
          cm.sp('p', 12),
          cm.w({ percent: 45 }),
          cm.flexDirection('col'),
          cm.justifyContent('between'),
          cm.textColor('white'),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
        webStyle={{
          background:
            'linear-gradient(135deg, var(--color-primary) 0%, var(--color-primary-mid) 50%, var(--color-secondary) 100%)',
        }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('bottom', -24),
            cm.w(96),
            cm.h(96),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', 12),
            cm.offset('top', 12),
            cm.w(32),
            cm.h(32),
            cm.cornerRadius('full'),
            cm.opacity(30),
            cm.blur('2xl'),
          )}
          style={{ background: 'var(--color-accent)' }}
          aria-hidden="true"
        />

        <Link
          to="/"
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(3),
          )}
        >
          <BrandWordmark as="span" size="lg" invert withTagline />
        </Link>

        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            'stack-y',
            cm.spaceBetween(6, 'vertical'),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.opacity(70),
            )}
          >
            {t('authShell.brandEyebrow', {}, { defaultValue: 'One place · Every detail' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('5xl'),
              cm.when({ from: 'xl' }).textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 1.05 }),
            )}
          >
            {APP_TAGLINE}
          </h1>
          <div
            className={cm.cn(cm.w(24), cm.h(1), cm.cornerRadius('full'), cm.bgColor('surface', 30))}
            aria-hidden="true"
          />
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.textColor('white', 80),
              cm.maxW('md'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'authShell.brandBody',
              {},
              {
                defaultValue:
                  'Guest list, RSVPs, budget, vendors, and seating — the whole wedding, calmly organized.',
              },
            )}
          </p>
        </div>

        {/* Glass invitation showcase */}
        <figure
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.backdropBlur('md'),
            cm.borderWidth(),
            cm.borderColor('surface', undefined, 10),
          )}
          style={{ background: 'var(--color-auth-panel-card, rgba(0, 0, 0, 0.25))' }}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('mb', 3),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            <span
              className={cm.cn(
                cm.sp('px', 2),
                cm.sp('py', 1),
                cm.cornerRadius('md'),
                cm.textColor('white'),
              )}
              style={{ background: 'var(--color-accent)' }}
            >
              {t('authShell.inviteChip', {}, { defaultValue: 'RSVP by Jun 1' })}
            </span>
            <span className={cm.cn(cm.textColor('white', 60), cm.fontFamily('mono'))}>
              WEDD1NG202
            </span>
          </div>
          <h2
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('bold'),
              cm.lineHeight('snug'),
              cm.sp('mb', 1),
            )}
          >
            {t('authShell.inviteNames', {}, { defaultValue: 'Clara & Julian' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('white', 70),
              cm.sp('mb', 4),
            )}
          >
            {t(
              'authShell.inviteWhen',
              {},
              { defaultValue: 'Sat · Jun 21 · 4:00 PM · Linden Hall Estate' },
            )}
          </p>
          <p className={cm.cn(cm.textSize('sm'), cm.lineHeight('snug'), cm.sp('mb', 3))}>
            {t(
              'authShell.testimonialQuote',
              { appName: APP_NAME },
              {
                defaultValue:
                  '“{{appName}} turned 14 spreadsheets and a group chat into one calm checklist.”',
              },
            )}
          </p>
          <figcaption
            className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'), cm.sp('mb', 5))}
          >
            {t(
              'authShell.testimonialAttribution',
              {},
              { defaultValue: '— Priya & Sam, married August 2026' },
            )}
          </figcaption>
          <ul
            className={cm.cn(
              cm.stack(2),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('surface', undefined, 15),
              cm.sp('pt', 4),
            )}
          >
            {STUDIO_PILLARS.map((pillar) => (
              <li
                key={pillar.key}
                className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2.5))}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(7),
                    cm.h(7),
                    cm.flexShrink(0),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface', 15),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                    {pillar.icon}
                  </span>
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.letterSpacing('wide'),
                  )}
                >
                  {t(`authShell.studio.${pillar.key}`, {}, { defaultValue: pillar.defaultLabel })}
                </span>
              </li>
            ))}
          </ul>
        </figure>
      </AuthShellPanel>

      {/* Form panel */}
      <AuthShellCardColumn className={cm.cn(cm.flexFactor(1), cm.position('relative'))}>
        <Link
          to="/"
          className={cm.cn(
            cm.hiddenFrom('lg'),
            cm.position('absolute'),
            cm.offset('top', 6),
            cm.offset('left', 6),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
          )}
        >
          <BrandWordmark as="span" size="md" />
        </Link>

        <div
          className={cm.cn(
            cm.w('full'),
            cm.maxW('md'),
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.stack(6),
          )}
        >
          <div className={cm.stack(2)}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {eyebrow}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {heading}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {subtext}
            </p>
          </div>

          <div
            className={cm.cn(
              cm.sp('p', 8),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.shadow('sm'),
              'stack-y',
              cm.spaceBetween(5, 'vertical'),
            )}
          >
            {children}
          </div>

          <p
            className={cm.cn(cm.textSize('sm'), cm.textCenter, cm.textColor('on-surface-variant'))}
          >
            {bottomLinkText}{' '}
            <Link
              to={bottomLinkTo}
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.sp('ml', 1),
              )}
            >
              {bottomLinkLabel}
            </Link>
          </p>

          <footer
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('pt', 6),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <div className={cm.flex({ align: 'center', gap: 'sm' })}>
              <button
                type="button"
                onClick={openTerms}
                className={cm.cn(cm.when({ on: 'hover' }).textColor('on-surface'))}
              >
                {t('nav.terms', {}, { defaultValue: 'Terms' })}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={openPrivacy}
                className={cm.cn(cm.when({ on: 'hover' }).textColor('on-surface'))}
              >
                {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              </button>
            </div>
            <span className={cm.flex({ align: 'center', gap: 'xs' })}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                verified_user
              </span>
              {t('authShell.secure', {}, { defaultValue: 'Secure sign-in' })}
            </span>
          </footer>
        </div>
      </AuthShellCardColumn>
      {modals}
    </div>
  )
}

export default AuthShell
