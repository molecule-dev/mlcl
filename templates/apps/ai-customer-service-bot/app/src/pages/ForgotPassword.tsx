import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { post } from '@molecule/app-http'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

function ForgotPassword() {
  const { t } = useTranslation()
  const cm = getClassMap()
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
      await post('/api/users/forgot-password', { email })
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
        data-mol-id="page-forgot-sent"
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.minH('screen'),
          cm.bgColor('background'),
          cm.textColor('on-surface'),
          cm.antialiased,
        )}
      >
        <main
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.sp('p', 6),
            cm.flexGrow(),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.w('[40vw]'),
              cm.h('[40vw]'),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('top', { percent: -10 }),
              cm.offset('left', { percent: -10 }),
              cm.bgColor('surface-container'),
              cm.blur('3xl'),
              cm.opacity(50),
              cm.mixBlend('multiply'),
              cm.pointerEvents('none'),
            )}
          ></div>
          <div
            className={cm.cn(
              cm.w('[50vw]'),
              cm.h('[50vw]'),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('bottom', { percent: -10 }),
              cm.offset('right', { percent: -10 }),
              cm.bgColor('surface-variant'),
              cm.blur('3xl'),
              cm.opacity(30),
              cm.mixBlend('multiply'),
              cm.pointerEvents('none'),
            )}
          ></div>
          <div
            className={cm.cn(
              cm.sp('p', 10),
              cm.w('full'),
              cm.textCenter,
              cm.maxW('[420px]'),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('xl'),
              cm.position('relative'),
              cm.zIndex(10),
            )}
            style={{ boxShadow: 'var(--shadow-lg)' }}
          >
            <h1
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.sp('mb', 2),
                cm.textPrimary,
                cm.textSize({ rem: 2.75 }),
                cm.letterSpacing('tight'),
                cm.lineHeight('none'),
                cm.fontFamily('headline'),
              )}
            >
              {t('common.appName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
            </h1>
            <p
              data-mol-id="forgot-sent"
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 4),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t('forgotPassword.sent', {}, { defaultValue: 'Check your email for a reset link.' })}
            </p>
            <Link
              data-mol-id="forgot-back-to-login"
              className={cm.cn(
                cm.sp('mt', 6),
                cm.display('inline-block'),
                cm.fontWeight('medium'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textColor('primary-container'),
                cm.transition('colors'),
                cm.textSize({ rem: 0.875 }),
              )}
              to="/login"
            >
              {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
            </Link>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div
      data-mol-id="page-forgot-password"
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <main
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('p', 6),
          cm.flexGrow(),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
      >
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.w('[40vw]'),
            cm.h('[40vw]'),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('top', { percent: -10 }),
            cm.offset('left', { percent: -10 }),
            cm.bgColor('surface-container'),
            cm.blur('3xl'),
            cm.opacity(50),
            cm.mixBlend('multiply'),
            cm.pointerEvents('none'),
          )}
        ></div>
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.w('[50vw]'),
            cm.h('[50vw]'),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('bottom', { percent: -10 }),
            cm.offset('right', { percent: -10 }),
            cm.bgColor('surface-variant'),
            cm.blur('3xl'),
            cm.opacity(30),
            cm.mixBlend('multiply'),
            cm.pointerEvents('none'),
          )}
        ></div>
        <div
          className={cm.cn(
            cm.sp('p', 10),
            cm.w('full'),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('xl'),
            cm.maxW({ px: 420 }),
            cm.position('relative'),
            cm.zIndex(10),
          )}
          style={{ boxShadow: 'var(--shadow-lg)' }}
        >
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 8))}>
            <h1
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.sp('mb', 2),
                cm.textPrimary,
                cm.textSize({ rem: 2.75 }),
                cm.letterSpacing('tight'),
                cm.lineHeight('none'),
                cm.fontFamily('headline'),
              )}
            >
              {t('common.appName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'forgotPassword.subtitle',
                {},
                { defaultValue: 'Enter your email to receive a password reset link.' },
              )}
            </p>
          </div>
          <form data-mol-id="forgot-form" className={cm.stack(6)} onSubmit={handleSubmit}>
            <div className={cm.stack(4)}>
              <div>
                <label
                  className={cm.cn(
                    cm.fontWeight('medium'),
                    cm.sp('ml', 1),
                    cm.display('block'),
                    cm.textSize({ rem: 0.6875 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface'),
                    cm.sp('mb', 1.5),
                  )}
                  htmlFor="email"
                >
                  {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                </label>
                <div className={cm.position('relative')}>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.sp('pl', 3),
                      cm.sp('pr', 3),
                      cm.position('absolute'),
                      cm.inset(0, 'y'),
                      cm.offset('left', 0),
                      cm.pointerEvents('none'),
                      cm.textColor('outline'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ rem: 1.25 }))}>
                      mail
                    </span>
                  </span>
                  <input
                    data-mol-id="forgot-email"
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('pl', 10),
                      cm.sp('pr', 4),
                      cm.sp('py', 3),
                      cm.textSize('sm'),
                      cm.bgColor('surface-container-low'),
                      cm.borderColor('transparent'),
                      cm.cornerRadius('xl'),
                      cm.textColor('on-surface'),
                      cm.when({ on: 'focus' }).ring(2),
                      cm.when({ on: 'focus' }).ringColor('primary', 30),
                      cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                      cm.when({ on: 'focus' }).borderColor('transparent'),
                      cm.transition('all'),
                      cm.duration(300),
                    )}
                    id="email"
                    name="email"
                    placeholder={t(
                      'forgotPassword.emailPlaceholder',
                      {},
                      { defaultValue: 'agent@rapport.io' },
                    )}
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
            </div>
            {error && (
              <p
                data-mol-id="forgot-error"
                role="alert"
                className={cm.cn(cm.textSize('sm'), cm.textCenter, cm.textColor('error'))}
              >
                {error}
              </p>
            )}
            <div>
              <button
                data-mol-id="forgot-submit"
                className={cm.cn(
                  cm.w('full'),
                  cm.flex({ justify: 'center' }),
                  cm.sp('px', 4),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.sp('py', 3.5),
                  cm.borderWidth(),
                  cm.borderColor('transparent'),
                  cm.cornerRadius('xl'),
                  cm.textColor('on-primary'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                  cm.transition('transform'),
                  cm.duration(300),
                  cm.ease('out'),
                  cm.shadow({
                    x: 0,
                    y: 8,
                    blur: 16,
                    spread: -4,
                    color: { rgb: [37, 99, 235], alpha: 0.2 },
                  }),
                )}
                type="submit"
                disabled={loading}
              >
                {loading
                  ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                  : t('forgotPassword.submit', {}, { defaultValue: 'Send Reset Link' })}
              </button>
            </div>
          </form>
          <div className={cm.cn(cm.sp('mt', 8), cm.textCenter, cm.textSize('sm'))}>
            <Link
              data-mol-id="forgot-back-link"
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textColor('primary-container'),
                cm.transition('colors'),
              )}
              to="/login"
            >
              {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}

export default ForgotPassword
export { ForgotPassword, ForgotPassword as ForgotPasswordPage }
