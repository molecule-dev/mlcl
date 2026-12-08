import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from '../components/BrandWordmark.js'
import { AuthField } from './Login.js'

export function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { requestStatus, requestError, requestReset } = usePasswordReset()
  // Cross-view auth form persistence — the email typed here carries to
  // Reset Password (and back to Login/Signup). NOT cleared on submit so it
  // survives the navigation to the reset view.
  const { fields: authFormFields, setField: setAuthFormField } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const isSent = requestStatus === 'resolved'
  const isPending = requestStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await requestReset({ email })
    } catch (_error) {
      // error state is tracked inside the requestReset hook
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.gradientDirection('br'),
        cm.gradientFrom('blue-50'),
        cm.gradientVia('slate-50'),
        cm.gradientTo('emerald-50'),
        cm.antialiased,
      )}
    >
      <main className={cm.cn(cm.w('full'), cm.maxW('md'), cm.stack(8))}>
        <Link to="/" className={cm.cn(cm.flex({ align: 'center', gap: 'sm', justify: 'center' }))}>
          <BrandWordmark as="span" size="lg" />
        </Link>

        <div
          className={cm.cn(
            cm.sp('p', 8),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('xl'),
            cm.shadowColor('blue-500', 5),
          )}
        >
          {isSent ? (
            <div className={cm.cn(cm.stack(4), cm.textCenter)}>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(16),
                  cm.h(16),
                  cm.roundedFull,
                  cm.sp('mx', 'auto'),
                  cm.bgColor('success-light'),
                  cm.textColor('success'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}>mark_email_read</span>
              </div>
              <h2
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('foreground'),
                )}
              >
                {t('common.checkYourInbox', {}, { defaultValue: 'Check your inbox' })}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('foreground-secondary'))}>
                {t(
                  'forgotPassword.sentBody',
                  { email },
                  { defaultValue: 'We sent a reset link to {{email}}. It expires in 60 minutes.' },
                )}
              </p>
              <Link
                to="/login"
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.textColor('blue-600'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.sp('mt', 2),
                )}
              >
                {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
              </Link>
            </div>
          ) : (
            <>
              <div className={cm.stack(2)}>
                <h2
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('foreground'),
                  )}
                >
                  {t('auth.resetPassword.title', {}, { defaultValue: 'Reset your password' })}
                </h2>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('foreground-secondary'))}>
                  {t(
                    'forgotPassword.subheading',
                    {},
                    {
                      defaultValue:
                        'Enter your email and we\u2019ll send you a link to set a new password.',
                    },
                  )}
                </p>
              </div>
              <form onSubmit={handleSubmit} className={cm.cn(cm.stack(4), cm.sp('mt', 6))}>
                <AuthField
                  label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                  icon="mail"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
                {requestError && (
                  <p
                    className={cm.cn(
                      cm.sp('p', 3),
                      cm.textSize('xs'),
                      cm.cornerRadius('lg'),
                      cm.bgColor('rose-50'),
                      cm.textColor('error'),
                      cm.borderWidth(),
                      cm.borderColor('rose-200'),
                    )}
                  >
                    {requestError.message}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={isPending}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('xl'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('blue-600'),
                    cm.gradientTo('emerald-500'),
                    cm.textColor('white'),
                    cm.shadow('lg'),
                    cm.when({ on: 'hover' }).shadow('xl'),
                    cm.when({ on: 'disabled' }).opacity(50),
                    cm.transition('all'),
                  )}
                >
                  {isPending
                    ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                    : t(
                        'auth.forgotPassword.sendResetLink',
                        {},
                        { defaultValue: 'Send reset link' },
                      )}
                </button>
              </form>
              <p
                className={cm.cn(
                  cm.textCenter,
                  cm.textSize('sm'),
                  cm.textColor('foreground-secondary'),
                  cm.sp('mt', 6),
                )}
              >
                {t('forgotPassword.remember', {}, { defaultValue: 'Remember your password?' })}{' '}
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textColor('blue-600'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  )
}

export default ForgotPassword
export { ForgotPassword as ForgotPasswordPage }
