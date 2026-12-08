import React from 'react'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'

function SavedPropertiesFooter() {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <footer
      className={cm.cn(cm.bgColor('surface-container-low'), cm.sp('mt', 20))}
      data-mol-id="footer-01"
    >
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', justify: 'between', gap: 'lg' }),
          cm.sp('px', 8),
          cm.sp('py', 12),
          cm.mxAuto,
          cm.when({ from: 'md' }).flexDirection('row'),
          cm.w('full'),
          cm.maxW('7xl'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
            cm.when({ from: 'md' }).alignItems('start'),
          )}
        >
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xl'),
              'font-manrope',
              cm.textColor('success'),
            )}
          >
            {t('footer.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
          </span>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              'font-inter',
              cm.letterSpacing('normal'),
              cm.textColor('foreground-secondary'),
            )}
          >
            {t(
              'footer.copyrightCurated',
              {
                year: new Date().getFullYear(),
                brand: t(
                  'footer.brandName',
                  { appName: APP_NAME },
                  { defaultValue: '{{appName}}' },
                ),
              },
              { defaultValue: '© {{year}} {{brand}}. Architectural Curation.' },
            )}
          </p>
        </div>
        <div className={cm.cn(cm.flex({ justify: 'center', wrap: 'wrap', gap: 'xl' }))}>
          <LegalModalLinks
            linkClassName={cm.cn(
              'font-inter',
              cm.textSize('sm'),
              cm.letterSpacing('normal'),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.when({ dark: true, on: 'hover' }).textColor('emerald-300'),
              cm.transition('colors'),
            )}
            appName={APP_NAME}
            loadContent={loadContent}
            privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
            termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
          />
        </div>
      </div>
    </footer>
  )
}

export default SavedPropertiesFooter
export { SavedPropertiesFooter }
