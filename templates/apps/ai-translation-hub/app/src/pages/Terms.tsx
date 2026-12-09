import { Link } from 'react-router'

import { ContentPageShell } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'

interface Section {
  id: string
  titleKey: string
  titleDefault: string
  bodyKey: string
  bodyDefault: string
}

const SECTIONS: Section[] = [
  {
    id: 'account',
    titleKey: 'nav.yourAccount',
    titleDefault: 'Your account',
    bodyKey: 'terms.account.body',
    bodyDefault:
      'You are responsible for keeping your sign-in credentials secret. You can delete your account at any time from Settings; deletion purges every project, segment, glossary term, and memory entry tied to that workspace.',
  },
  {
    id: 'usage',
    titleKey: 'terms.usage.title',
    titleDefault: 'Acceptable use',
    bodyKey: 'terms.usage.body',
    bodyDefault: `You agree not to upload content you do not have rights to translate, and not to use ${APP_NAME} for translation of clearly illegal material.`,
  },
  {
    id: 'billing',
    titleKey: 'settings.billing',
    titleDefault: 'Billing',
    bodyKey: 'terms.billing.body',
    bodyDefault:
      'Paid plans are billed monthly or yearly via Stripe. You can cancel anytime; access continues through the end of the paid period.',
  },
  {
    id: 'changes',
    titleKey: 'terms.changes.title',
    titleDefault: 'Changes',
    bodyKey: 'terms.changes.body',
    bodyDefault:
      'We will let you know in-app if these terms materially change; continued use after notice means you accept the updates.',
  },
]

export function Terms() {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <ContentPageShell
      dataMolId="page-terms"
      header={<Header />}
      footer={<Footer />}
      eyebrow={t('nav.legal', {}, { defaultValue: 'Legal' })}
      title={t('terms.title', {}, { defaultValue: 'Terms of service' })}
      subtitle={t(
        'terms.intro',
        { app: APP_NAME },
        {
          defaultValue: `These terms govern your use of the ${APP_NAME} translation workspace. By creating an account you agree to them.`,
        },
      )}
    >
      <div className={cm.cn(cm.stack(8))}>
        {SECTIONS.map((s) => (
          <section key={s.id} data-mol-id={`terms-${s.id}`} className={cm.cn(cm.stack(2))}>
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
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {t('terms.lastUpdated', {}, { defaultValue: 'Last updated: 2026-05-01' })}
        </p>
        <Link
          to="/"
          data-mol-id="terms-back-home"
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('auth.backToHomeArrow', {}, { defaultValue: '← Back to home' })}
        </Link>
      </div>
    </ContentPageShell>
  )
}

export default Terms
export { Terms as TermsPage }
