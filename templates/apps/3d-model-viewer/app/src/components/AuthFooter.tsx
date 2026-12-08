import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'
export function AuthFooter() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <footer
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.sp('px', 8),
        cm.sp('py', 6),
        cm.w('full'),
        cm.fontWeight('medium'),
        cm.position('fixed'),
        cm.offset('bottom', 0),
        cm.opacity(60),
        cm.bgColor('transparent'),
        cm.textColor('primary'),
        cm.fontFamily('Inter'),
        cm.textSize({ px: 11 }),
        cm.textTransform('uppercase'),
        cm.letterSpacing({ em: 0.05 }),
        cm.zIndex(10),
        cm.pointerEvents('none'),
      )}
    >
      <div>
        {t(
          'authFooter.copyright',
          { year: new Date().getFullYear(), appName: APP_NAME },
          { defaultValue: '© {{year}} {{appName}} Visualization. Precision Crafted.' },
        )}
      </div>
      <div className={cm.cn(cm.flex({ gap: 6 }), cm.pointerEvents('auto'))}>
        <LegalModalLinks
          linkClassName={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
          appName={APP_NAME}
          loadContent={loadContent}
          privacyLabel={t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
          termsLabel={t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
        />
      </div>
    </footer>
  )
}

export default AuthFooter
