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
  bodyKey?: string
  bodyDefault?: string
  listKeys?: Array<{ key: string; default: string }>
}

const SECTIONS: Section[] = [
  {
    id: 'collect',
    titleKey: 'privacy.collect.title',
    titleDefault: 'What we store',
    listKeys: [
      {
        key: 'privacy.collect.account',
        default: 'Account: email, hashed password, display name, last sign-in.',
      },
      {
        key: 'privacy.collect.history',
        default:
          'Game history: every guess you submit, per-day results, and the streak and distribution stats they produce.',
      },
      {
        key: 'privacy.collect.gameplay',
        default:
          'Leaderboard presence: your display name next to your streak on the public stats board, retained per your subscription tier.',
      },
      {
        key: 'privacy.collect.billing',
        default:
          'Billing: subscription status and the Stripe identifiers required to operate your plan.',
      },
    ],
  },
  {
    id: 'share',
    titleKey: 'privacy.share.title',
    titleDefault: 'Who can see your data',
    bodyKey: 'privacy.share.body',
    bodyDefault:
      'Your guesses and stats stay private; only your display name and streak appear on the leaderboard. Server logs are retained for 30 days for incident response and then deleted.',
  },
  {
    id: 'rights',
    titleKey: 'privacy.rights.title',
    titleDefault: 'Your controls',
    bodyKey: 'privacy.rights.body',
    bodyDefault:
      'Delete your account from Settings to permanently remove all of your data within 30 days.',
  },
]

export function Privacy() {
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
        data-mol-id="page-privacy"
        data-testid="privacy-page"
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
          {t('privacy.title', {}, { defaultValue: 'Privacy notice' })}
        </h1>
        <p className={cm.cn(cm.sp('mb', 8), cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'privacy.intro',
            { app: APP_NAME },
            {
              defaultValue:
                '{{app}} respects your privacy. This page summarises the data we store, why we store it, and how to remove it.',
            },
          )}
        </p>
        <div className={cm.cn(cm.stack(8))}>
          {SECTIONS.map((s) => (
            <section key={s.id} data-mol-id={`privacy-${s.id}`} className={cm.cn(cm.stack(2))}>
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.fontFamily('display'),
                )}
              >
                {t(s.titleKey, {}, { defaultValue: s.titleDefault })}
              </h2>
              {s.listKeys ? (
                <ul
                  className={cm.cn(
                    cm.stack(2),
                    cm.prose,
                    cm.textColor('on-surface-variant'),
                    cm.listStyle('disc'),
                    cm.listStyle('inside'),
                  )}
                >
                  {s.listKeys.map((item) => (
                    <li key={item.key}>{t(item.key, {}, { defaultValue: item.default })}</li>
                  ))}
                </ul>
              ) : null}
              {s.bodyKey ? (
                <p className={cm.cn(cm.prose, cm.textColor('on-surface-variant'))}>
                  {t(s.bodyKey, {}, { defaultValue: s.bodyDefault ?? '' })}
                </p>
              ) : null}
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

export default Privacy
