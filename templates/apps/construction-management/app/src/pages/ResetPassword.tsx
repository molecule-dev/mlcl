import { type FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { OAuthButtons } from '../components/OAuthButtons.js'

function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const { resetPassword } = useAuth() as ReturnType<typeof useAuth> & {
    resetPassword: (token: string | null, password: string) => Promise<void>
  }
  const navigate = useNavigate()
  const [token] = useConsumedSearchParam('token')

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await resetPassword(token, password)
      setDone(true)
      setTimeout(() => navigate('/login'), 1500)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(
              'auth.resetPassword.couldNotReset',
              {},
              { defaultValue: 'Could not reset password.' },
            ),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.sp('p', 6),
        cm.sp('py', 16),
        cm.bgColor('background'),
        cm.textColor('on-background'),
        cm.minH('screen'),
        cm.when({ part: 'selection' }).bgColor('primary-fixed'),
        cm.when({ part: 'selection' }).textColor('primary'),
      )}
    >
      <main
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.w('full'),
          cm.maxW({ px: 1080 }),
          cm.sp('mx', 'auto'),
        )}
      >
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'xl' }),
            cm.when({ from: 'lg' }).gridColumns(2),
            cm.w('full'),
            cm.alignItems('start'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center' }),
              cm.sp('p', 16),
              cm.bgColor('surface'),
              cm.w('full'),
              cm.cornerRadius('2xl'),
              'custom-shadow',
            )}
          >
            <div className={cm.cn(cm.sp('mb', 12), cm.textCenter)}>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
                  cm.sp('mb', 4),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(10),
                    cm.h(10),
                    'brand-gradient',
                    cm.cornerRadius('xl'),
                    cm.textColor('on-primary'),
                  )}
                >
                  <span
                    className={cm.cn('material-symbols-outlined')}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    construction
                  </span>
                </div>
                <span
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('black'),
                    cm.letterSpacing('tighter'),
                    cm.textColor('on-background'),
                  )}
                >
                  {t('brand.name', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
                </span>
              </div>
              <h1
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 2),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-background'),
                )}
              >
                {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('resetPassword.subtitle', {}, { defaultValue: 'Enter your new password below' })}
              </p>
            </div>
            {done ? (
              <div
                role="status"
                data-testid="reset-password-done"
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('p', 6),
                  cm.cornerRadius('xl'),
                  cm.bgColor('success-light'),
                  cm.textColor('success'),
                  cm.textSize('sm'),
                  cm.textAlign('center'),
                )}
              >
                {t(
                  'resetPassword.done',
                  {},
                  { defaultValue: 'Password updated. Redirecting to sign in…' },
                )}
              </div>
            ) : (
              <form className={cm.cn(cm.stack(6), cm.w('full'))} onSubmit={handleSubmit}>
                {error && (
                  <div
                    role="alert"
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('p', 3),
                      cm.textSize('sm'),
                      cm.textAlign('center'),
                      cm.bgColor('error-light'),
                      cm.textColor('error'),
                      cm.cornerRadius('lg'),
                    )}
                  >
                    {error}
                  </div>
                )}
                <div className={cm.cn(cm.stack(2))}>
                  <div
                    className={cm.cn(
                      cm.flex({ justify: 'between', align: 'center' }),
                      cm.sp('ml', 1),
                    )}
                  >
                    <label
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.display('block'),
                        cm.letterSpacing('wide'),
                        cm.textColor('on-background'),
                      )}
                      htmlFor="password"
                    >
                      {t(
                        'settings.changePasswordModal.newPassword',
                        {},
                        { defaultValue: 'New Password' },
                      )}
                    </label>
                    <Link
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textPrimary,
                        cm.when({ on: 'hover' }).opacity(80),
                        cm.transition('opacity'),
                      )}
                      to="/forgot-password"
                    >
                      {t('auth.login.forgotPassword', {}, { defaultValue: 'Forgot password?' })}
                    </Link>
                  </div>
                  <input
                    className={cm.cn(
                      cm.sp('px', 5),
                      cm.sp('py', 4),
                      cm.w('full'),
                      cm.bgColor('surface-container-low'),
                      cm.when({ on: 'focus' }).bgColor('surface'),
                      cm.borderWidth(0),
                      'ghost-border',
                      cm.cornerRadius('xl'),
                      cm.textColor('on-background'),
                      cm.when({ on: 'focus' }).ring(2),
                      cm.when({ on: 'focus' }).ringColor('primary', 20),
                      cm.transition('all'),
                      cm.duration(300),
                      cm.outline('none'),
                    )}
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={8}
                    disabled={loading}
                  />
                </div>
                <button
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
                    cm.fontWeight('bold'),
                    cm.sp('py', 4),
                    cm.sp('mt', 4),
                    cm.w('full'),
                    'brand-gradient',
                    cm.textColor('on-primary'),
                    cm.cornerRadius('xl'),
                    cm.shadow('lg'),
                    cm.shadowColor('primary', 20),
                    cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                    cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                    cm.transition('all'),
                    cm.duration(200),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                  type="submit"
                  disabled={loading || !password}
                >
                  {loading
                    ? t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })
                    : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
                  <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
                    arrow_forward
                  </span>
                </button>
              </form>
            )}
            <div className={cm.cn(cm.sp('mt', 10), cm.textCenter)}>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'resetPassword.newUserPrompt',
                  { appName: APP_NAME },
                  { defaultValue: 'New to {{appName}}?' },
                )}
                <Link
                  className={cm.cn(
                    cm.textPrimary,
                    cm.fontWeight('bold'),
                    cm.sp('ml', 1),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.underlineOffset(4),
                  )}
                  to="/signup"
                >
                  {t('resetPassword.signUpLink', {}, { defaultValue: 'Sign up for free' })}
                </Link>
              </p>
            </div>
            <div className={cm.cn(cm.sp('mt', 10), cm.w('full'))}>
              <OAuthButtons />
            </div>
          </div>

          {/* Field guidance rail (the design's side panel) */}
          <aside
            data-mol-id="reset-password-guidance"
            aria-label={t(
              'resetPassword.guidance.label',
              {},
              { defaultValue: 'New password requirements' },
            )}
            className={cm.cn(cm.spaceBetween(5, 'vertical'), cm.w('full'))}
          >
            <div
              className={cm.cn(
                cm.sp('p', 6),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface'),
                'custom-shadow',
                cm.spaceBetween(4, 'vertical'),
              )}
            >
              <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.w(9),
                    cm.h(9),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary-container'),
                    cm.textColor('on-primary-container'),
                    cm.flexShrink(0),
                  )}
                >
                  <span
                    className="material-symbols-outlined"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    password
                  </span>
                </span>
                <h2
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t(
                    'resetPassword.guidance.title',
                    {},
                    { defaultValue: 'Set New Jobsite Access Password' },
                  )}
                </h2>
              </div>
              <ul className={cm.spaceBetween(2, 'vertical')}>
                {[
                  {
                    key: 'resetPassword.guidance.rule1',
                    def: 'At least 8 characters — a passphrase beats a password.',
                  },
                  {
                    key: 'resetPassword.guidance.rule2',
                    def: 'Never reuse the trailer-workstation shared login here.',
                  },
                  {
                    key: 'resetPassword.guidance.rule3',
                    def: 'The reset link is single-use and expires in fifteen minutes.',
                  },
                ].map((rule) => (
                  <li key={rule.key} className={cm.flex({ gap: 'sm', align: 'start' })}>
                    <span
                      aria-hidden="true"
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textColor('tertiary'),
                        cm.flexShrink(0),
                        cm.textSize('sm'),
                      )}
                    >
                      check_circle
                    </span>
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(rule.key, {}, { defaultValue: rule.def })}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <div
              className={cm.cn(
                cm.sp('p', 6),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container'),
                cm.spaceBetween(2, 'vertical'),
              )}
            >
              <h3 className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'))}>
                {t(
                  'resetPassword.sso.title',
                  {},
                  { defaultValue: 'Prefer Single Sign-On Verification?' },
                )}
              </h3>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'resetPassword.sso.body',
                  {},
                  {
                    defaultValue:
                      'If your trade partner enterprise uses unified federated identity, skip password updates entirely — continue with the enterprise SSO option in the sign-in card and the password stays with your identity provider.',
                  },
                )}
              </p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  )
}

export default ResetPassword
export { ResetPassword, ResetPassword as ResetPasswordPage }
