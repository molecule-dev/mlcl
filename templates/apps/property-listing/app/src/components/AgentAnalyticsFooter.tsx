import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'
export default function AgentAnalyticsFooter() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <footer
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.sp('py', 6),
        cm.sp('px', 12),
        cm.sp('ml', 64),
        cm.bgColor('success-light'),
        cm.w('[calc(100%-16rem)]'),
        cm.sp('mt', 'auto'),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('emerald-900', undefined, 5),
      )}
    >
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('medium'),
          'font-inter',
          cm.textColor('success', 50),
          cm.letterSpacing('wide'),
          cm.textTransform('uppercase'),
        )}
      >
        {t(
          'agentAnalyticsFooter.copyright',
          { year: new Date().getFullYear(), companyName: APP_NAME },
          { defaultValue: '© {{year}} {{companyName}}. All rights reserved.' },
        )}
      </p>
      <div className={cm.flex({ gap: 'xl' })}>
        <LegalModalLinks
          linkClassName={cm.cn(
            cm.textColor('success', 50),
            cm.textSize('xs'),
            cm.letterSpacing('wide'),
            cm.textTransform('uppercase'),
            cm.fontWeight('medium'),
            cm.when({ on: 'hover' }).textColor('success'),
            cm.when({ dark: true, on: 'hover' }).textColor('emerald-300'),
            cm.transition('colors'),
          )}
          appName={APP_NAME}
          loadContent={loadContent}
          privacyLabel={t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
          termsLabel={t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
        />
        <Link
          className={cm.cn(
            cm.textColor('success', 50),
            cm.textSize('xs'),
            cm.letterSpacing('wide'),
            cm.textTransform('uppercase'),
            cm.fontWeight('medium'),
            cm.when({ on: 'hover' }).textColor('success'),
            cm.when({ dark: true, on: 'hover' }).textColor('emerald-300'),
            cm.transition('colors'),
          )}
          to="/help"
        >
          {t('common.support', {}, { defaultValue: 'Support' })}
        </Link>
      </div>
    </footer>
  )
}
export { AgentAnalyticsFooter }
