import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'
function LandingFooter() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <footer
      className={cm.cn(
        cm.w('full'),
        cm.sp('py', 16),
        cm.sp('px', 8),
        cm.sp('mt', 24),
        cm.bgColor('surface-secondary'),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('border'),
      )}
    >
      <div
        className={cm.cn(
          cm.grid({ cols: 2, gap: 8 }),
          cm.maxW('7xl'),
          cm.mxAuto,
          cm.when({ from: 'md' }).gridColumns(4),
          cm.when({ from: 'lg' }).gridColumns(6),
        )}
      >
        <div className={cm.cn(cm.columnSpan(2), cm.when({ from: 'lg' }).columnSpan(2))}>
          <Link
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('black'),
              cm.textColor('foreground'),
              cm.sp('mb', 4),
              cm.display('inline-block'),
            )}
            to="/"
          >
            {t('landingFooter.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
          </Link>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mb', 6),
              cm.maxW('xs'),
              cm.textColor('foreground-secondary'),
            )}
          >
            {t(
              'landingFooter.tagline',
              {},
              {
                defaultValue:
                  'The premium 3D visualization platform for technical artisans and creative studios.',
              },
            )}
          </p>
          <div className={cm.cn(cm.textSize('xs'), cm.textColor('foreground-tertiary'))}>
            {t(
              'footer.copyright',
              { year: new Date().getFullYear(), appName: APP_NAME },
              { defaultValue: '© {{year}} {{appName}} Visualization. Precision Crafted.' },
            )}
          </div>
        </div>
        <div className={cm.flex({ direction: 'col', gap: 3 })}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.sp('mb', 2),
              cm.textColor('foreground'),
            )}
          >
            {t('nav.product', {}, { defaultValue: 'Product' })}
          </span>
          {/* Footer links only point to real routes — placeholder
          tools/pricing/learning/careers/etc. were removed because they 404'd. */}
          <Link
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.textSize('sm'),
              cm.transition('colors'),
              cm.display('inline-block'),
              cm.sp('py', 2),
            )}
            to="/models"
          >
            {t('landingFooter.showcase', {}, { defaultValue: 'Showcase' })}
          </Link>
          <Link
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.textSize('sm'),
              cm.transition('colors'),
              cm.display('inline-block'),
              cm.sp('py', 2),
            )}
            to="/upload"
          >
            {t('landingFooter.upload', {}, { defaultValue: 'Upload a model' })}
          </Link>
        </div>
        <div className={cm.flex({ direction: 'col', gap: 3 })}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.sp('mb', 2),
              cm.textColor('foreground'),
            )}
          >
            {t('form.company', {}, { defaultValue: 'Company' })}
          </span>
          <Link
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.textSize('sm'),
              cm.transition('colors'),
              cm.display('inline-block'),
              cm.sp('py', 2),
            )}
            to="/about"
          >
            {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About {{appName}}' })}
          </Link>
        </div>
        <div className={cm.flex({ direction: 'col', gap: 3 })}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.sp('mb', 2),
              cm.textColor('foreground'),
            )}
          >
            {t('landingFooter.legalHeading', {}, { defaultValue: 'Legal' })}
          </span>
          <LegalModalLinks
            linkClassName={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.textSize('sm'),
              cm.transition('colors'),
              cm.textAlign('left'),
              cm.sp('py', 2),
              cm.display('inline-block'),
            )}
            appName={APP_NAME}
            loadContent={loadContent}
            privacyLabel={t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
            termsLabel={t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
          />
        </div>
      </div>
    </footer>
  )
}

export default LandingFooter
export { LandingFooter }
