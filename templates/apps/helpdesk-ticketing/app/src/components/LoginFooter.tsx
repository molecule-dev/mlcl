import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'

function LoginFooter() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const legalLinkClass = cm.cn(
    cm.textSize({ px: 10 }),
    cm.fontWeight('bold'),
    cm.textColor('foreground-tertiary'),
    cm.textTransform('uppercase'),
    cm.letterSpacing('widest'),
    cm.when({ on: 'hover' }).textColor('primary'),
    cm.transition('colors'),
  )
  return (
    <footer
      className={cm.cn(
        cm.sp('mt', 12),
        cm.flex({ direction: 'col', align: 'center' }),
        cm.stack(4),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ wrap: 'wrap', justify: 'center' }),
          cm.columnGap(8),
          cm.rowGap(2),
        )}
      >
        <LegalModalLinks
          linkClassName={legalLinkClass}
          appName={APP_NAME}
          loadContent={loadContent}
          privacyLabel={t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
          termsLabel={t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
        />
      </div>
      <p
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.textColor('foreground-secondary'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wider'),
        )}
      >
        {t(
          'loginFooter.copyright',
          { year: new Date().getFullYear(), appName: APP_NAME },
          { defaultValue: '© {{year}} {{appName}} Support' },
        )}
      </p>
    </footer>
  )
}

export default LoginFooter
export { LoginFooter }
