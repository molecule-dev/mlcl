import { Link } from 'react-router'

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
      'You are responsible for your account activity. Play fair — do not scrape the word list or automate plays. Do not impersonate other people.',
  },
  {
    id: 'billing',
    titleKey: 'settings.billing',
    titleDefault: 'Billing',
    bodyKey: 'terms.billing.body',
    bodyDefault:
      'Paid plans renew automatically until cancelled from Settings. You can cancel at any time; access continues until the end of the current billing period.',
  },
  {
    id: 'acceptable',
    titleKey: 'terms.acceptable.title',
    titleDefault: 'Acceptable use',
    bodyKey: 'terms.acceptable.body',
    bodyDefault:
      'No harassment, no copyrighted media you do not own, no scraping our APIs. We may suspend accounts that abuse the service.',
  },
]

export function Terms() {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.fontFamily('body'),
      )}
    >
      <Header />
      <main
        data-mol-id="page-terms"
        data-testid="terms-page"
        className={cm.cn(
          cm.flex1,
          cm.mxAuto,
          cm.w('full'),
          cm.maxW('3xl'),
          cm.sp('px', 6),
          cm.sp('py', 12),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.sp('mb', 3),
            cm.fontFamily('label'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('nav.legal', {}, { defaultValue: 'Legal' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mb', 3),
            cm.fontFamily('display'),
          )}
        >
          {t('terms.title', {}, { defaultValue: 'Terms of service' })}
        </h1>
        <p className={cm.cn(cm.sp('mb', 8), cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'terms.intro',
            { app: APP_NAME },
            {
              defaultValue:
                'By using {{app}} you agree to the rules below. If you cannot accept them, please do not use the service.',
            },
          )}
        </p>
        <div className={cm.cn(cm.stack(8))}>
          {SECTIONS.map((s) => (
            <section key={s.id} data-mol-id={`terms-${s.id}`} className={cm.cn(cm.stack(2))}>
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.fontFamily('display'),
                )}
              >
                {t(s.titleKey, {}, { defaultValue: s.titleDefault })}
              </h2>
              <p className={cm.cn(cm.prose, cm.textColor('on-surface-variant'))}>
                {t(s.bodyKey, {}, { defaultValue: s.bodyDefault })}
              </p>
            </section>
          ))}
        </div>
        <p className={cm.cn(cm.sp('mt', 8), cm.textSize('xs'))}>
          <Link to="/" className={cm.cn(cm.textColor('primary'), cm.fontWeight('bold'))}>
            {t('auth.backToHomeArrow', {}, { defaultValue: '← Back to home' })}
          </Link>
        </p>
      </main>
      <Footer />
    </div>
  )
}

export default Terms
