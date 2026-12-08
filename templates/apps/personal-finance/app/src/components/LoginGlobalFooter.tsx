import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'
function LoginGlobalFooter() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const securityUnavailableLabel = t(
    'loginGlobalFooter.securityUnavailable',
    {},
    { defaultValue: 'Security center is not available in this build yet.' },
  )
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'between' }),
        cm.sp('px', 12),
        cm.sp('py', 8),
        cm.w('full'),
        cm.when({ from: 'md' }).flexDirection('row'),
        cm.gap(6),
      )}
    >
      <span
        className={cm.cn(
          cm.textSize('lg'),
          cm.fontWeight('black'),
          cm.textColor('primary'),
          cm.fontFamily('headline'),
          cm.letterSpacing('tighter'),
        )}
      >
        {t('loginGlobalFooter.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
      </span>
      <p
        className={cm.cn(
          cm.fontWeight('semibold'),
          'font-inter',
          cm.textSize({ px: 10 }),
          cm.textTransform('uppercase'),
          cm.letterSpacing({ em: 0.2 }),
          cm.textColor('foreground-secondary'),
        )}
      >
        {t(
          'loginGlobalFooter.copyright',
          { year: new Date().getFullYear(), appName: APP_NAME },
          { defaultValue: '© {{year}} {{appName}} Financial Services. All rights reserved.' },
        )}
      </p>
      <nav className={cm.cn(cm.flex(), cm.gap(6))}>
        <LegalModalLinks
          show="both"
          linkClassName={cm.cn(
            'font-inter',
            cm.textSize({ px: 10 }),
            cm.fontWeight('semibold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.2 }),
            cm.textColor('foreground-secondary'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
          appName={APP_NAME}
          loadContent={loadContent}
          privacyLabel={t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
          termsLabel={t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
        />
        <button
          type="button"
          disabled
          title={securityUnavailableLabel}
          className={cm.cn(
            cm.fontWeight('semibold'),
            'font-inter',
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.2 }),
            cm.textColor('foreground-tertiary'),
            cm.transition('colors'),
            cm.opacity(60),
            cm.cursor('not-allowed'),
            cm.bgColor('transparent'),
            cm.borderWidth(0),
            cm.sp('p', 0),
          )}
        >
          {t('nav.security', {}, { defaultValue: 'Security' })}
        </button>
      </nav>
    </div>
  )
}

export default LoginGlobalFooter
export { LoginGlobalFooter }
