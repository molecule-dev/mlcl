import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AuthBrandPanel } from '../components/AuthBrandPanel.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { authConfig } from '../config.js'

export function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  // Cross-view auth form persistence — the email typed here carries to
  // Reset Password (and back to Login/Signup). NOT cleared on submit so it
  // survives the navigation to the reset view.
  const { fields: authFormFields, setField: setAuthFormField } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    // Yield a frame so the spinner DOM update flushes before the network
    // request fires.
    await new Promise((resolve) => setTimeout(resolve, 80))
    try {
      await http.post(`${authConfig.baseURL}${authConfig.forgotPasswordEndpoint}`, { email })
      setSent(true)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(
              'auth.forgotPassword.couldNotSendResetLink',
              {},
              { defaultValue: 'Could not send reset link.' },
            ),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({}),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.flexDirection('col'),
        cm.when({ from: 'md' }).flexDirection('row'),
      )}
    >
      <AuthBrandPanel />
      <section
        className={cm.cn(
          cm.sp('p', 8),
          cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
          cm.w('full'),
          cm.when({ from: 'md' }).w({ percent: 45 }),
          cm.when({ from: 'lg' }).sp('p', 16),
          cm.position('relative'),
        )}
      >
        <div className={cm.cn(cm.hiddenFrom('md'), cm.alignSelf('start'), cm.sp('mb', 12))}>
          <BrandWordmark as="span" size="lg" />
        </div>

        <div className={cm.cn(cm.w('full'), cm.maxW({ px: 440 }))}>
          <header
            className={cm.cn(
              cm.sp('mb', 10),
              cm.textAlign('center'),
              cm.when({ from: 'md' }).textAlign('left'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('mb', 3),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.3 }),
                cm.textColor('primary'),
              )}
            >
              {t('auth.resetPassword.accountRecovery', {}, { defaultValue: 'Account recovery' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.sp('mb', 2),
                cm.letterSpacing('tight'),
              )}
            >
              {t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
            </h1>
            <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
              {t(
                'forgotPassword.subheading',
                {},
                { defaultValue: 'Enter your email to receive a reset link.' },
              )}
            </p>
          </header>

          {sent ? (
            <div
              role="status"
              aria-live="polite"
              className={cm.cn(
                cm.sp('p', 5),
                cm.sp('mb', 6),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.bgColor('success', 10),
                cm.textColor('success'),
              )}
            >
              <p className={cm.fontWeight('bold')}>
                {t('common.checkYourInbox', {}, { defaultValue: 'Check your inbox' })}
              </p>
              <p className={cm.cn(cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
                {t(
                  'forgotPassword.successBody',
                  { email },
                  { defaultValue: 'A reset link is on its way to {{email}}.' },
                )}
              </p>
            </div>
          ) : (
            <>
              {error ? (
                <div
                  role="alert"
                  aria-live="assertive"
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.sp('mb', 4),
                    cm.textSize('sm'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('error', 10),
                    cm.textColor('error'),
                  )}
                >
                  {error}
                </div>
              ) : null}

              <form className={cm.cn(cm.spaceBetween(6, 'vertical'))} onSubmit={handleSubmit}>
                <div>
                  <label
                    htmlFor="forgot-email"
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.sp('mb', 2),
                      cm.display('block'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
                  </label>
                  <div className={cm.position('relative')}>
                    <span
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.inset(0, 'y'),
                        cm.offset('left', 0),
                        cm.sp('px', 3),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.textColor('on-surface-variant'),
                        cm.pointerEvents('none'),
                      )}
                      aria-hidden="true"
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>mail</span>
                    </span>
                    <input
                      id="forgot-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t(
                        'auth.passwordPlaceholderCompanyEmail',
                        {},
                        { defaultValue: 'you@company.com' },
                      )}
                      className={cm.cn(
                        cm.sp('pl', 10),
                        cm.sp('pr', 3),
                        cm.sp('py', 3),
                        cm.textSize('sm'),
                        cm.w('full'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.cornerRadius('lg'),
                        cm.when({ on: 'focus' }).ring(2),
                        cm.when({ on: 'focus' }).ringColor('primary'),
                        cm.when({ on: 'focus' }).borderColor('primary'),
                        cm.transition('colors'),
                      )}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className={cm.cn(
                    cm.sp('py', 3),
                    cm.sp('px', 4),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.w('full'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.cornerRadius('lg'),
                    cm.when({ on: 'hover' }).bgColor('primary-dark'),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringOffset(2),
                    cm.when({ on: 'focus' }).ringColor('primary'),
                    cm.transition('colors'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                >
                  {loading
                    ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                    : t('forgotPassword.submit', {}, { defaultValue: 'Send Reset Link' })}
                </button>
              </form>
            </>
          )}

          <p
            className={cm.cn(
              cm.sp('mt', 10),
              cm.textSize('sm'),
              cm.textCenter,
              cm.textColor('on-surface-variant'),
            )}
          >
            <Link
              to="/login"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).opacity(80),
              )}
              style={{ color: 'var(--color-accent-text, var(--color-accent))' }}
            >
              {t('forgotPassword.backToLogin', {}, { defaultValue: '← Back to Sign In' })}
            </Link>
          </p>
        </div>
      </section>
    </div>
  )
}

export default ForgotPassword
