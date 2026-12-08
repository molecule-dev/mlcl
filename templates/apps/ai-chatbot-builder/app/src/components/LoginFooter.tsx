import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'
function LoginFooter() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <footer className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', justify: 'between' }),
          cm.w('full'),
          cm.sp('px', 8),
          cm.sp('py', 8),
          cm.maxW('7xl'),
          cm.mxAuto,
          cm.when({ from: 'md' }).flexDirection('row'),
          cm.gap(4),
        )}
      >
        <div
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.fontFamily('Inter'),
            cm.letterSpacing('normal'),
          )}
        >
          {t(
            'loginFooter.copyright',
            { year: new Date().getFullYear(), appName: APP_NAME },
            { defaultValue: '© {{year}} {{appName}}. The chatbot builder for AI-native teams.' },
          )}
        </div>
        <div className={cm.cn(cm.flex(), cm.gap(6))}>
          <LegalModalLinks
            linkClassName={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
              cm.fontFamily('Inter'),
              cm.textSize('sm'),
            )}
            appName={APP_NAME}
            loadContent={loadContent}
            privacyLabel={t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
            termsLabel={t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
          />
          <Link
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
              cm.fontFamily('Inter'),
              cm.textSize('sm'),
            )}
            to="/about"
          >
            {t('nav.about', {}, { defaultValue: 'About' })}
          </Link>
          <Link
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
              cm.fontFamily('Inter'),
              cm.textSize('sm'),
            )}
            to="/help"
          >
            {t('loginFooter.helpCenter', {}, { defaultValue: 'Help Center' })}
          </Link>
        </div>
      </div>
    </footer>
  )
}

export default LoginFooter
export { LoginFooter }
