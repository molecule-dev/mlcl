import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  // Cross-view auth form persistence — the email typed here carries to
  // Reset Password (and back to Login/Signup). NOT cleared on submit so it
  // survives the navigation to the reset view.
  const { fields: authFormFields, setField: setAuthFormField } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await http.post('/users/forgot-password', { email })
      setSent(true)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('forgotPassword.sendError', {}, { defaultValue: 'Could not send reset email' }),
      )
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <div
        className={cm.cn(
          cm.minH('screen'),
          cm.flex({ align: 'center', justify: 'center' }),
          cm.bgColor('surface-container-lowest'),
          cm.textColor('on-surface'),
          cm.fontFamily('body'),
          cm.position('relative'),
          cm.overflow('hidden'),
          'bg-terminal-pattern',
        )}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', '1/2'),
            cm.offset('left', '1/2'),
            cm.translateX('-1/2'),
            cm.translateY('-1/2'),
            cm.w({ px: 800 }),
            cm.h({ px: 800 }),
            cm.bgColor('primary', 5),
            cm.cornerRadius('full'),
            cm.blur({ px: 120 }),
            cm.pointerEvents('none'),
          )}
        ></div>
        <div
          className={cm.cn(
            cm.w('full'),
            cm.sp('mx', 4),
            cm.maxW({ px: 420 }),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 8))}>
            <h1
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('4xl'),
                cm.sp('mb', 2),
                cm.fontFamily('headline'),
                cm.letterSpacing('tighter'),
                cm.textColor('on-surface'),
              )}
            >
              {t('common.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontFamily('label'),
                cm.textColor('on-surface-variant', 70),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('forgotPassword.tagline', {}, { defaultValue: 'Agent development platform' })}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.sp('p', 8),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('lg'),
              cm.position('relative'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
            )}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.bgColor('surface-variant', 5),
                cm.backdropBlur({ px: 24 }),
                cm.cornerRadius('lg'),
                cm.zIndex(-10),
                cm.pointerEvents('none'),
              )}
            ></div>
            <p
              data-mol-id="forgot-sent"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textCenter,
                cm.fontFamily('body'),
                cm.textColor('on-surface'),
              )}
            >
              {t('forgotPassword.sent', {}, { defaultValue: 'Check your email for a reset link.' })}
            </p>
          </div>
          <div className={cm.cn(cm.sp('mt', 8), cm.textCenter)}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontFamily('body'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'auth.login.rememberedYourPassword',
                {},
                { defaultValue: 'Remembered your password?' },
              )}{' '}
              <Link
                className={cm.cn(
                  cm.fontFamily('label'),
                  cm.textColor('secondary'),
                  cm.when({ on: 'hover' }).textColor('secondary-fixed'),
                  cm.transition('colors'),
                  cm.sp('ml', 1),
                )}
                to="/login"
              >
                {t('forgotPassword.signIn', {}, { defaultValue: 'Sign in →' })}
              </Link>
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ align: 'center', justify: 'center' }),
        cm.bgColor('surface-container-lowest'),
        cm.textColor('on-surface'),
        cm.fontFamily('body'),
        cm.position('relative'),
        cm.overflow('hidden'),
        'bg-terminal-pattern',
      )}
    >
      {/* Ambient Glow Background */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', '1/2'),
          cm.offset('left', '1/2'),
          cm.translateX('-1/2'),
          cm.translateY('-1/2'),
          cm.w({ px: 800 }),
          cm.h({ px: 800 }),
          cm.bgColor('primary', 5),
          cm.cornerRadius('full'),
          cm.blur({ px: 120 }),
          cm.pointerEvents('none'),
        )}
      ></div>
      <div
        className={cm.cn(
          cm.w('full'),
          cm.sp('mx', 4),
          cm.maxW({ px: 420 }),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        {/* Logo Section */}
        <div className={cm.cn(cm.textCenter, cm.sp('mb', 8))}>
          <h1
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('4xl'),
              cm.sp('mb', 2),
              cm.fontFamily('headline'),
              cm.letterSpacing('tighter'),
              cm.textColor('on-surface'),
            )}
          >
            {t('common.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontFamily('label'),
              cm.textColor('on-surface-variant', 70),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t('forgotPassword.tagline', {}, { defaultValue: 'Agent development platform' })}
          </p>
        </div>
        {/* Login Card */}
        <div
          className={cm.cn(
            cm.sp('p', 8),
            cm.bgColor('surface-container-low'),
            cm.cornerRadius('lg'),
            cm.position('relative'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 15),
          )}
        >
          {/* Glassmorphism subtle overlay */}
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.bgColor('surface-variant', 5),
              cm.backdropBlur({ px: 24 }),
              cm.cornerRadius('lg'),
              cm.zIndex(-10),
              cm.pointerEvents('none'),
            )}
          ></div>
          <form className={cm.stack(5)} onSubmit={handleSubmit}>
            <div className={cm.stack(4)}>
              {/* Email Input */}
              <div>
                <label
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.display('block'),
                    cm.fontFamily('label'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 1.5),
                  )}
                  htmlFor="email"
                >
                  {t('forgotPassword.emailLabel', {}, { defaultValue: 'Email / Identifier' })}
                </label>
                <input
                  className={cm.cn(
                    cm.w('full'),
                    cm.textSize('sm'),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('on-surface'),
                    cm.fontFamily('label'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 15),
                    cm.when({ on: 'focus' }).borderColor('secondary'),
                    cm.when({ on: 'focus' }).ring(1),
                    cm.when({ on: 'focus' }).ringColor('secondary'),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.transition('colors'),
                    cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 40),
                  )}
                  id="email"
                  placeholder={t(
                    'forgotPassword.emailPlaceholder',
                    {},
                    { defaultValue: 'sysadmin@neuron.local' },
                  )}
                  required={true}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={!!error}
                />
              </div>
            </div>
            {error && (
              <p
                role="alert"
                className={cm.cn(cm.textSize('xs'), cm.fontFamily('label'), cm.textColor('error'))}
              >
                {error}
              </p>
            )}
            {/* Send Reset Link Button */}
            <button
              className={cm.cn(
                cm.w('full'),
                cm.fontWeight('semibold'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.flex({ align: 'center', justify: 'center', gap: 2 }),
                'kinetic-gradient',
                cm.textColor('on-primary-fixed'),
                cm.fontFamily('headline'),
                cm.letterSpacing('tight'),
                cm.cornerRadius('lg'),
                cm.transition('all'),
              )}
              type="submit"
              disabled={loading}
            >
              <span>
                {loading
                  ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                  : t('forgotPassword.submit', {}, { defaultValue: 'Send Reset Link' })}
              </span>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>send</span>
            </button>
          </form>
        </div>
        {/* Footer */}
        <div className={cm.cn(cm.sp('mt', 8), cm.textCenter)}>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontFamily('body'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'auth.login.rememberedYourPassword',
              {},
              { defaultValue: 'Remembered your password?' },
            )}{' '}
            <Link
              className={cm.cn(
                cm.fontFamily('label'),
                cm.textColor('secondary'),
                cm.when({ on: 'hover' }).textColor('secondary-fixed'),
                cm.transition('colors'),
                cm.sp('ml', 1),
              )}
              to="/login"
            >
              {t('forgotPassword.signIn', {}, { defaultValue: 'Sign in →' })}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

export default ForgotPassword
export { ForgotPassword, ForgotPassword as ForgotPasswordPage }
