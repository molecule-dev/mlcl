import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'
import { SafeLink } from './SafeLink.js'
function LoginFooter() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <footer className={cm.cn(cm.w('full'), cm.sp('mt', 20), cm.bgColor('surface-container-low'))}>
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', justify: 'between', align: 'center', gap: 'lg' }),
          cm.sp('px', 8),
          cm.sp('py', 12),
          cm.mxAuto,
          cm.maxW('7xl'),
          cm.when({ from: 'md' }).flexDirection('row'),
        )}
      >
        <SafeLink
          to="/"
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontFamily('serif'),
            cm.italic,
            cm.textColor('foreground'),
          )}
        >
          {t('common.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
        </SafeLink>
        <div
          className={cm.cn(
            cm.flex({ wrap: 'wrap', justify: 'center' }),
            cm.columnGap(8),
            cm.rowGap(4),
          )}
        >
          <SafeLink
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontFamily('sans'),
              cm.letterSpacing('wide'),
              cm.textTransform('uppercase'),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('foreground'),
              cm.transition('all'),
            )}
            to="/help"
          >
            {t('loginFooter.help', {}, { defaultValue: 'Help' })}
          </SafeLink>
          <SafeLink
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontFamily('sans'),
              cm.letterSpacing('wide'),
              cm.textTransform('uppercase'),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('foreground'),
              cm.transition('all'),
            )}
            to="/about"
          >
            {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About {{appName}}' })}
          </SafeLink>
          <LegalModalLinks
            linkClassName={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontFamily('sans'),
              cm.letterSpacing('wide'),
              cm.textTransform('uppercase'),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('foreground'),
              cm.transition('all'),
            )}
            appName={APP_NAME}
            loadContent={loadContent}
            privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
            termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
          />
        </div>
        <div
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontFamily('sans'),
            cm.letterSpacing('wide'),
            cm.textTransform('uppercase'),
            cm.textColor('foreground-secondary'),
          )}
        >
          {t(
            'loginFooter.copyright',
            { year: new Date().getFullYear(), appName: APP_NAME },
            { defaultValue: '© {{year}} {{appName}}. All rights reserved.' },
          )}
        </div>
      </div>
    </footer>
  )
}

export default LoginFooter
export { LoginFooter }
