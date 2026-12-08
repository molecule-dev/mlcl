import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

interface VendryAuthShellProps {
  /** Heading shown above the form. */
  heading: string
  /** Subheading / supporting copy beneath the heading. */
  subheading?: string
  /** The form/CTA card content. */
  children: React.ReactNode
  /** Optional bottom prompt (link to sister auth page). */
  bottomPrompt?: React.ReactNode
}

/**
 * Two-panel auth shell — left brand panel (gradient + decorative orbs +
 * marketing pitch + sample storefront pill); right card with the form.
 *
 * Translated from property-listing's two-panel decorated-card pattern
 * (catalog §13.3 — Decorated-Card with Brand Panel) and tinted with the
 * Vendry palette.
 */
export function VendryAuthShell({
  heading,
  subheading,
  children,
  bottomPrompt,
}: VendryAuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.display('grid'),
        cm.when({ from: 'lg' }).gridTemplate([{ fr: 1.05 }, { fr: 1 }]),
      )}
    >
      {/* LEFT — brand panel (hidden on mobile) */}
      <aside
        className={cm.cn(
          cm.sp('p', 12),
          cm.display('hidden'),
          cm.when({ from: 'lg' }).display('flex'),
          cm.flexDirection('col'),
          cm.justifyContent('between'),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientVia('primary-container'),
          cm.gradientTo('info'),
          cm.textColor('on-primary'),
        )}
      >
        <Link
          to="/"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.fontWeight('bold'),
            cm.textSize('xl'),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          <BrandWordmark as="span" size="md" />
        </Link>

        <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.maxW('md'))}>
          <p
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.sp('mb', 4),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.roundedFull,
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
            )}
          >
            {t('vendryAuthShell.eyebrow', {}, { defaultValue: 'Marketplace · 2026' })}
          </p>
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 1.05 }),
              cm.fontWeight('extrabold'),
            )}
          >
            {APP_TAGLINE}
          </h2>
          <p
            className={cm.cn(
              cm.sp('mt', 6),
              cm.textSize('lg'),
              cm.opacity(85),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'vendryAuthShell.pitch',
              {},
              {
                defaultValue:
                  'Sign in to manage your shop, track orders across every vendor, and discover bold collections from independent makers.',
              },
            )}
          </p>

          {/* Sample storefront pill — gives logged-out visitors a peek inside */}
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.sp('p', 4),
              cm.sp('mt', 8),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 20),
            )}
          >
            <img
              src="https://picsum.photos/seed/vendry-auth-vendor/72/72"
              alt=""
              className={cm.cn(
                cm.h(12),
                cm.w(12),
                cm.cornerRadius('xl'),
                cm.objectFit('cover'),
                cm.ring(2),
                cm.ringColor('white', 40),
              )}
            />
            <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
              <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('base'))}>
                {t('vendryAuthShell.sampleVendorName', {}, { defaultValue: 'Mira & Co. Ceramics' })}
              </p>
              <p className={cm.cn(cm.textSize('xs'), cm.opacity(70))}>
                {t(
                  'vendryAuthShell.sampleVendorMeta',
                  {},
                  { defaultValue: 'Verified · 4.9 ★ · 1,240 sales' },
                )}
              </p>
            </div>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.sp('px', 2),
                cm.sp('py', 1),
                cm.roundedFull,
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('surface', 20),
              )}
            >
              {t('vendryAuthShell.sampleVendorTag', {}, { defaultValue: 'Featured' })}
            </span>
          </div>
        </div>

        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.position('relative'),
            cm.zIndex(10),
            cm.opacity(70),
          )}
        >
          {t(
            'vendryAuthShell.footerNote',
            { appName: APP_NAME },
            { defaultValue: '© {{appName}} — every maker, one marketplace.' },
          )}
        </p>

        {/* Decorative blurred orbs */}
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -32),
            cm.offset('top', -24),
            cm.w({ rem: 28 }),
            cm.h({ rem: 28 }),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
          aria-hidden
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -24),
            cm.offset('bottom', { rem: -12 }),
            cm.w({ rem: 26 }),
            cm.h({ rem: 26 }),
            cm.cornerRadius('full'),
            cm.bgColor('info', 40),
            cm.blur('3xl'),
          )}
          aria-hidden
        />
      </aside>

      {/* RIGHT — form card */}
      <main
        className={cm.cn(
          cm.flex({ direction: 'col', justify: 'center', align: 'center' }),
          cm.sp('p', 6),
          cm.minH('screen'),
        )}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'), cm.stack(6))}>
          <Link
            to="/"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.fontWeight('bold'),
              cm.textSize('lg'),
              cm.hiddenFrom('lg'),
              cm.textColor('primary'),
            )}
          >
            <BrandWordmark as="span" size="sm" />
          </Link>
          <header className={cm.cn(cm.stack(2))}>
            <h1
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.letterSpacing('tight'),
                cm.fontWeight('extrabold'),
                cm.textColor('on-surface'),
              )}
            >
              {heading}
            </h1>
            {subheading && (
              <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
                {subheading}
              </p>
            )}
          </header>
          <div
            className={cm.cn(
              cm.sp('p', 8),
              cm.cornerRadius('3xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface'),
              cm.shadow('sm'),
            )}
          >
            {children}
          </div>
          {bottomPrompt && (
            <div
              className={cm.cn(
                cm.textSize('sm'),
                cm.textCenter,
                cm.textColor('on-surface-variant'),
              )}
            >
              {bottomPrompt}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

export default VendryAuthShell
