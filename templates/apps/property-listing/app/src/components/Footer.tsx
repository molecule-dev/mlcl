import React from 'react'
import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'

export function Footer() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const legalLinkClass = cm.cn(
    cm.textSize('sm'),
    cm.textColor('foreground-secondary'),
    'font-inter',
    cm.when({ on: 'hover' }).textColor('success'),
    cm.when({ dark: true, on: 'hover' }).textColor('emerald-300'),
    cm.transition('colors'),
  )
  return (
    <footer
      className={cm.cn(
        cm.w('full'),
        cm.sp('mt', 20),
        cm.sp('py', 12),
        cm.sp('px', 8),
        cm.flex({ direction: 'col', justify: 'between', align: 'center' }),
        cm.when({ from: 'md' }).flexDirection('row'),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('border'),
        cm.bgColor('surface'),
      )}
    >
      <div
        className={cm.cn(
          cm.sp('mb', 6),
          cm.textCenter,
          cm.when({ from: 'md' }).sp('mb', 0),
          cm.when({ from: 'md' }).textAlign('left'),
        )}
      >
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('xl'),
            cm.sp('mb', 2),
            cm.textColor('success'),
            'font-manrope',
            cm.display('block'),
          )}
        >
          {t('footer.brand', { brand: APP_NAME }, { defaultValue: '{{brand}}' })}
        </span>
        <p className={cm.cn(cm.textSize('sm'), 'font-inter', cm.textColor('foreground-secondary'))}>
          {t(
            'footer.copyright',
            { year: new Date().getFullYear(), brand: APP_NAME },
            { defaultValue: '© {{year}} {{brand}}. All rights reserved.' },
          )}
        </p>
      </div>
      <div className={cm.flex({ gap: 'xl' })}>
        <Link
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('foreground-secondary'),
            'font-inter',
            cm.when({ on: 'hover' }).textColor('success'),
            cm.when({ dark: true, on: 'hover' }).textColor('emerald-300'),
            cm.transition('colors'),
          )}
          to="/about"
        >
          {t('nav.about', {}, { defaultValue: 'About' })}
        </Link>
        <LegalModalLinks
          linkClassName={legalLinkClass}
          appName={APP_NAME}
          loadContent={loadContent}
          privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
          termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
        />
      </div>
    </footer>
  )
}
export default Footer
