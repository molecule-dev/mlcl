import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'

interface AuthUser {
  id?: string
  name?: string
  email?: string
  planKey?: string
}

interface BillingStatus {
  planKey?: string
  name?: string
  planExpiresAt?: string | null
  planAutoRenews?: boolean
}

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in (res as object)) {
    return (res as { data: T }).data
  }
  return res as T
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<AuthUser>()
  const [billing, setBilling] = useState<BillingStatus | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get('/api/billing/status')
      .then((res) => {
        if (cancelled) return
        const data = unwrap<BillingStatus>(res)
        if (data) setBilling(data)
      })
      .catch(() => {
        /* billing optional */
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const planLabel = billing?.name ?? billing?.planKey ?? user?.planKey ?? 'free'
  const expires = billing?.planExpiresAt
    ? new Date(billing.planExpiresAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null

  return (
    <div className={cm.cn(cm.sp('p', 8), cm.flex({ direction: 'col' }), cm.stack(8))}>
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.32 }),
            cm.textColor('primary-dark'),
          )}
        >
          {t(
            'settings.eyebrow',
            { appName: APP_NAME },
            { defaultValue: '{{appName}} \u00b7 Settings' },
          )}
        </p>
        <h1
          className={cm.cn(
            cm.sp('mt', 2),
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('settings.heading', {}, { defaultValue: 'Account settings' })}
        </h1>
        <p
          className={cm.cn(cm.sp('mt', 1), cm.textSize('base'), cm.textColor('on-surface-variant'))}
        >
          {t(
            'settings.subline',
            {},
            { defaultValue: 'Your profile, plan, and account preferences.' },
          )}
        </p>
      </header>

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(2),
          cm.gap(6),
        )}
      >
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.flex({ direction: 'col' }),
            cm.stack(4),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('sm'),
          )}
          data-testid="settings-profile"
        >
          <header className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(3))}>
            <span
              className={cm.cn(
                cm.w(11),
                cm.h(11),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.cornerRadius('xl'),
                cm.bgColor('primary', 10),
                cm.textColor('primary'),
              )}
            >
              <span
                className="material-symbols-outlined"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                account_circle
              </span>
            </span>
            <div>
              <h2
                className={cm.cn(
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('nav.profile', {}, { defaultValue: 'Profile' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('semibold'),
                )}
              >
                {t(
                  'settings.profile.sub',
                  {},
                  { defaultValue: 'Edit through the user menu in the sidebar.' },
                )}
              </p>
            </div>
          </header>
          <dl className={cm.cn(cm.flex({ direction: 'col' }), cm.stack(3))}>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.gap(3),
              )}
            >
              <dt
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('form.displayName', {}, { defaultValue: 'Display name' })}
              </dt>
              <dd
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                  cm.textAlign('right'),
                )}
                data-testid="settings-name"
              >
                {user?.name ?? t('settings.profile.unsetName', {}, { defaultValue: 'Not set' })}
              </dd>
            </div>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.gap(3),
              )}
            >
              <dt
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
              </dt>
              <dd
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                  cm.textAlign('right'),
                )}
                data-testid="settings-email"
              >
                {user?.email ?? '\u2014'}
              </dd>
            </div>
          </dl>
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.flex({ direction: 'col' }),
            cm.stack(4),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('sm'),
          )}
          data-testid="settings-plan"
        >
          <header className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(3))}>
            <span
              className={cm.cn(
                cm.w(11),
                cm.h(11),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.cornerRadius('xl'),
                cm.bgColor('primary', 10),
                cm.textColor('primary'),
              )}
            >
              <span
                className="material-symbols-outlined"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                credit_card
              </span>
            </span>
            <div>
              <h2
                className={cm.cn(
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('nav.planAndBilling', {}, { defaultValue: 'Plan & billing' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('semibold'),
                )}
              >
                {t(
                  'settings.plan.sub',
                  {},
                  { defaultValue: 'Manage your subscription on the pricing page.' },
                )}
              </p>
            </div>
          </header>
          <dl className={cm.cn(cm.flex({ direction: 'col' }), cm.stack(3))}>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.gap(3),
              )}
            >
              <dt
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('nav.currentPlan', {}, { defaultValue: 'Current plan' })}
              </dt>
              <dd
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                  cm.textAlign('right'),
                  cm.textTransform('capitalize'),
                )}
                data-testid="settings-plan-key"
              >
                {planLabel}
              </dd>
            </div>
            {expires ? (
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('between'),
                  cm.gap(3),
                )}
              >
                <dt
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('settings.plan.renews', {}, { defaultValue: 'Renews on' })}
                </dt>
                <dd
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                    cm.textAlign('right'),
                  )}
                >
                  {expires}
                </dd>
              </div>
            ) : null}
          </dl>
          <Link
            to="/pricing"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('xl'),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('white'),
              cm.shadow('md'),
              cm.w('fit'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.when({ on: 'hover' }).opacity(95),
              cm.transition('opacity'),
            )}
            data-testid="settings-manage-plan"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>open_in_new</span>
            {t('settings.plan.manage', {}, { defaultValue: 'Manage plan' })}
          </Link>
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.flex({ direction: 'col' }),
            cm.stack(4),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('sm'),
            cm.when({ from: 'lg' }).columnSpan(2),
          )}
          data-testid="settings-language"
        >
          <header className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(3))}>
            <span
              className={cm.cn(
                cm.w(11),
                cm.h(11),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.cornerRadius('xl'),
                cm.bgColor('primary', 10),
                cm.textColor('primary'),
              )}
            >
              <span
                className="material-symbols-outlined"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                language
              </span>
            </span>
            <div>
              <h2
                className={cm.cn(
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('footer.language', {}, { defaultValue: 'Language' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('semibold'),
                )}
              >
                {t(
                  'common.chooseTheLanguage',
                  {},
                  { defaultValue: 'Choose the language used throughout the app.' },
                )}
              </p>
            </div>
          </header>
          <LanguagePicker />
        </section>
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.flex({ direction: 'col' }),
            cm.stack(4),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('sm'),
            cm.when({ from: 'lg' }).columnSpan(2),
          )}
          data-testid="settings-appearance"
        >
          <header className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(3))}>
            <span
              className={cm.cn(
                cm.w(11),
                cm.h(11),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.cornerRadius('xl'),
                cm.bgColor('primary', 10),
                cm.textColor('primary'),
              )}
            >
              <span
                className="material-symbols-outlined"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                contrast
              </span>
            </span>
            <div>
              <h2
                className={cm.cn(
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('nav.appearance', {}, { defaultValue: 'Appearance' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('semibold'),
                )}
              >
                {t(
                  'common.toggleLightDark',
                  {},
                  { defaultValue: 'Toggle between light and dark mode.' },
                )}
              </p>
            </div>
          </header>
          <ThemeToggle />
        </section>
      </div>
    </div>
  )
}

export default Settings
