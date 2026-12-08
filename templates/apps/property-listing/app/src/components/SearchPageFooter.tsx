import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'
export default function SearchPageFooter() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <>
      {/* Footer Section */}
      <footer
        className={cm.cn(
          cm.sp('py', 12),
          cm.sp('mt', 20),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 20),
          cm.bgColor('surface-secondary'),
        )}
        data-mol-id="footer"
      >
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'start', justify: 'between', gap: 'xl' }),
            cm.mxAuto,
            cm.sp('px', 8),
            cm.maxW('7xl'),
            cm.when({ from: 'md' }).flexDirection('row'),
          )}
        >
          <div className={cm.maxW('xs')}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xl'),
                cm.sp('mb', 4),
                'font-manrope',
                cm.textColor('success'),
                cm.display('block'),
              )}
            >
              {t('footer.brandTitle', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
            </span>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('foreground-secondary'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'footer.description',
                {},
                {
                  defaultValue:
                    'Defining digital space with the same intentionality as a physical luxury home. Curating excellence in residential experiences.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.grid({ cols: 2, gap: 'xl' }),
              cm.w('full'),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.when({ from: 'md' }).w('auto'),
            )}
          >
            <div className={cm.flex({ direction: 'col', gap: 'md' })}>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.textColor('on-surface'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('form.company', {}, { defaultValue: 'Company' })}
              </span>
              <Link
                className={cm.cn(
                  'font-inter',
                  cm.textColor('foreground-secondary'),
                  cm.when({ on: 'hover' }).textColor('success'),
                  cm.transition('colors'),
                  cm.textSize('sm'),
                )}
                to="/about"
              >
                {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About {{appName}}' })}
              </Link>
              <Link
                className={cm.cn(
                  cm.textSize('sm'),
                  'font-inter',
                  cm.textColor('foreground-secondary'),
                  cm.when({ on: 'hover' }).textColor('success'),
                  cm.transition('colors'),
                )}
                to="/about"
              >
                {t('common.careers', {}, { defaultValue: 'Careers' })}
              </Link>
            </div>
            <div className={cm.flex({ direction: 'col', gap: 'md' })}>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.textColor('on-surface'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('footer.legalLabel', {}, { defaultValue: 'Legal' })}
              </span>
              <LegalModalLinks
                linkClassName={cm.cn(
                  'font-inter',
                  cm.textColor('foreground-secondary'),
                  cm.when({ on: 'hover' }).textColor('success'),
                  cm.transition('colors'),
                  cm.textSize('sm'),
                )}
                appName={APP_NAME}
                loadContent={loadContent}
                privacyLabel={t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
                termsLabel={t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
              />
            </div>
            <div className={cm.flex({ direction: 'col', gap: 'md' })}>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.textColor('on-surface'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('footer.supportLabel', {}, { defaultValue: 'Support' })}
              </span>
              <Link
                className={cm.cn(
                  cm.textSize('sm'),
                  'font-inter',
                  cm.textColor('foreground-secondary'),
                  cm.when({ on: 'hover' }).textColor('success'),
                  cm.transition('colors'),
                )}
                to="/help"
              >
                {t('footer.fairHousingGuide', {}, { defaultValue: 'Fair Housing Guide' })}
              </Link>
              <Link
                className={cm.cn(
                  'font-inter',
                  cm.textColor('foreground-secondary'),
                  cm.when({ on: 'hover' }).textColor('success'),
                  cm.transition('colors'),
                  cm.textSize('sm'),
                )}
                to="/help"
              >
                {t('common.helpCenter', {}, { defaultValue: 'Help Center' })}
              </Link>
            </div>
          </div>
        </div>
        <div
          className={cm.cn(
            cm.sp('mt', 12),
            cm.textCenter,
            cm.textSize('sm'),
            cm.sp('pt', 8),
            cm.textColor('foreground-tertiary'),
            'font-inter',
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('border'),
          )}
        >
          {t(
            'footer.copyrightHousing',
            { year: new Date().getFullYear(), brand: APP_NAME },
            { defaultValue: '© {{year}} {{brand}}. Equal Housing Opportunity.' },
          )}
        </div>
      </footer>
    </>
  )
}
export { SearchPageFooter }
