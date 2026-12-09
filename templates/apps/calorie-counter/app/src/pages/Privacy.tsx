import { ContentPageShell } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { Footer } from '../components/Footer.js'

interface Section {
  id: string
  titleKey: string
  titleDefault: string
  bodyKey: string
  bodyDefault: string
}

const SECTIONS: Section[] = [
  {
    id: 'collect',
    titleKey: 'privacy.collect.title',
    titleDefault: 'What we store',
    bodyKey: 'privacy.collect.body',
    bodyDefault:
      'Account: your email, hashed password, and display name; nutrition data: the foods, recipes, diary entries, weight logs, and daily goals you record; and billing: subscription status plus the Stripe customer/subscription identifiers required to run the plan you chose.',
  },
  {
    id: 'share',
    titleKey: 'privacy.share.title',
    titleDefault: 'Who can see your data',
    bodyKey: 'privacy.share.body',
    bodyDefault:
      'Only you. We never sell, share, or rent your nutrition data to third parties. Server logs are retained for 30 days for incident response and then deleted.',
  },
  {
    id: 'rights',
    titleKey: 'privacy.rights.title',
    titleDefault: 'Your controls',
    bodyKey: 'privacy.rights.body',
    bodyDefault:
      'You can review your diary and weight history at any time, or delete your account from Settings to permanently remove all of your data within 30 days.',
  },
  {
    id: 'contact',
    titleKey: 'privacy.contact.title',
    titleDefault: 'Questions',
    bodyKey: 'privacy.contact.body',
    bodyDefault:
      'Email privacy@nosh.app for any data-handling question. We answer every request within five business days.',
  },
]

export function Privacy() {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <ContentPageShell
      dataMolId="page-privacy"
      footer={<Footer />}
      eyebrow={t('nav.legal', {}, { defaultValue: 'Legal' })}
      title={t('privacy.title', {}, { defaultValue: 'Privacy policy' })}
      subtitle={t(
        'privacy.intro',
        {},
        {
          defaultValue: `How ${APP_NAME} collects, uses, and protects information about you and your nutrition data.`,
        },
      )}
    >
      <div className={cm.cn(cm.stack(8))}>
        {SECTIONS.map((s) => (
          <section key={s.id} data-mol-id={`privacy-${s.id}`} className={cm.cn(cm.stack(2))}>
            <h2
              className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.fontFamily('display'))}
            >
              {t(s.titleKey, {}, { defaultValue: s.titleDefault })}
            </h2>
            <p className={cm.cn(cm.prose, cm.textColor('on-surface-variant'))}>
              {t(s.bodyKey, {}, { defaultValue: s.bodyDefault })}
            </p>
          </section>
        ))}
      </div>
    </ContentPageShell>
  )
}

export default Privacy
export { Privacy as PrivacyPage }
