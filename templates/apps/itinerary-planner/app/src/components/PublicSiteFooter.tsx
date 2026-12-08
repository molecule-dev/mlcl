import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'
import { BrandWordmark } from './BrandWordmark.js'

/**
 * Public site footer for marketing/content pages (About, Privacy, Terms).
 * Mirrors the Landing page's inline footer chrome (brand wordmark, tagline,
 * navigation links, copyright) so the public surfaces share one brand voice.
 *
 * Privacy/Terms open IN-PLACE modals (`LegalModalLinks`) with the bonded
 * legal HTML pre-loaded via `loadContent`, so they never render empty — the
 * standalone `/privacy` and `/terms` routes still exist for direct/deep links.
 */
export function PublicSiteFooter() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <footer
      data-mol-id="public-site-footer"
      className={cm.cn(
        cm.bgColor('surface'),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('outline-variant', undefined, 40),
      )}
    >
      <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 12), cm.mxAuto)}>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
          )}
        >
          <BrandWordmark as="span" footer withTagline />
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }), cm.textSize('sm'))}>
            {/* inline-block py-2 keeps the wrapped rows at a tappable height
                on phones (20px-tall text links fail the ~40px target rule). */}
            <Link
              to="/about"
              className={cm.cn(
                cm.display('inline-block'),
                cm.sp('py', 2),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
            <Link
              to="/login"
              className={cm.cn(
                cm.display('inline-block'),
                cm.sp('py', 2),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
            <Link
              to="/signup"
              className={cm.cn(
                cm.display('inline-block'),
                cm.sp('py', 2),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
            </Link>
            <LegalModalLinks
              linkClassName={cm.cn(
                cm.display('inline-block'),
                cm.sp('py', 2),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
              appName={APP_NAME}
              loadContent={loadContent}
              privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
            />
          </div>
        </div>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.sp('mt', 8),
            cm.textCenter,
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'common.copyrightAllRightsReserved',
            { year: new Date().getFullYear(), app: APP_NAME },
            { defaultValue: '© {{year}} {{app}}. All rights reserved.' },
          )}
        </p>
      </div>
    </footer>
  )
}

export default PublicSiteFooter
