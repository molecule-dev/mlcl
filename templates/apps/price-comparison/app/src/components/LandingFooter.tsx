import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'
import { BrandWordmark } from './BrandWordmark.js'

/**
 * Public marketing-chrome footer shared by the Landing page and the
 * standalone public pages (About, Privacy, Terms). Privacy and Terms open
 * IN-PLACE modals via {@link LegalModalLinks} (same bonded content as the
 * /privacy and /terms routes) rather than navigating away.
 *
 * Restyled to reference/flagship-apps-designs/design-price-comparison-landing.html:
 * a warm surface-container-low grid with a Product column and a Company
 * column around the brand block.
 */
export function LandingFooter() {
  const cm = getClassMap()
  const { t } = useTranslation()

  const linkClassName = cm.cn(
    cm.textColor('on-surface-variant'),
    cm.when({ on: 'hover' }).textColor('primary'),
    cm.underlineOffset(4),
    cm.when({ on: 'hover' }).textDecoration('underline'),
    cm.transition('colors'),
    cm.duration(200),
  )
  const headingClassName = cm.cn(
    cm.fontWeight('semibold'),
    cm.textColor('on-surface'),
    cm.sp('mb', 2),
  )

  return (
    <footer
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 16),
        cm.w('full'),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('outline-variant', undefined, 50),
        cm.bgColor('surface-container-low'),
      )}
    >
      <div
        data-mol-id="landing-footer"
        className={cm.cn(
          cm.maxW('xl'),
          cm.mxAuto,
          cm.display('grid'),
          cm.gridColumns(2),
          cm.when({ from: 'md' }).gridColumns(4),
          cm.gap(8),
          cm.textSize('sm'),
        )}
      >
        <div
          className={cm.cn(
            cm.columnSpan(2),
            cm.when({ from: 'md' }).columnSpan(1),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.gap(4),
          )}
        >
          <BrandWordmark as="span" size="sm" footer />
          {/* App-scoped key: the shared `common.copyrightBuiltWithMolecule`
              already contains ". Built with Molecule.dev", which duplicated
              the sibling link below. */}
          <p className={cm.cn(cm.textColor('on-surface-variant'), cm.sp('mt', 2))}>
            {t(
              'landing.copyright',
              { year: new Date().getFullYear(), app: APP_NAME },
              { defaultValue: '© {{year}} {{app}}' },
            )}
            {' — Built with '}
            <a
              href="https://molecule.dev"
              target="_blank"
              rel="noopener noreferrer"
              className={cm.cn(
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.fontWeight('medium'),
              )}
            >
              Molecule.dev
            </a>
          </p>
        </div>
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          <h4 className={headingClassName}>
            {t('landing.footer.product', {}, { defaultValue: 'Product' })}
          </h4>
          <Link to="/about" className={linkClassName}>
            {t('landing.howItWorks', {}, { defaultValue: 'How it works' })}
          </Link>
          <Link to="/deals" className={linkClassName}>
            {t('landing.browseDeals', {}, { defaultValue: 'Browse Deals' })}
          </Link>
          <Link to="/alerts" className={linkClassName}>
            {t('landing.nav.alerts', {}, { defaultValue: 'Alerts' })}
          </Link>
          <Link to="/signup" className={linkClassName}>
            {t('auth.login.signUp', {}, { defaultValue: 'Sign up' })}
          </Link>
        </div>
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          <h4 className={headingClassName}>
            {t('landing.footer.company', {}, { defaultValue: 'Company' })}
          </h4>
          <Link to="/about" className={linkClassName}>
            {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About' })}
          </Link>
          <Link to="/pricing" className={linkClassName}>
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
        </div>
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          <h4 className={headingClassName}>
            {t('landing.footer.legal', {}, { defaultValue: 'Legal' })}
          </h4>
          <LegalModalLinks
            linkClassName={linkClassName}
            appName={APP_NAME}
            loadContent={loadContent}
          />
        </div>
      </div>
    </footer>
  )
}

export default LandingFooter
