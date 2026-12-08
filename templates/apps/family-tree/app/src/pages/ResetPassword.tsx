import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { useLogin, usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_COLOR } from '../branding.js'
import { AuthAside } from '../components/AuthAside.js'
import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { Footer } from '../components/Footer.js'

const submitGradient = `linear-gradient(135deg, ${BRAND_COLOR}, #14b8a6)`

export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { confirmStatus, confirmError, confirmReset } = usePasswordReset()
  const { login } = useLogin()

  const [token] = useConsumedSearchParam('token')
  const email = searchParams.get('email') || ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [mismatch, setMismatch] = useState(false)

  const isSubmitting = confirmStatus === 'pending'

  const strength = (() => {
    if (!password) return 0
    let score = 0
    if (password.length >= 8) score += 1
    if (/[A-Z]/.test(password)) score += 1
    if (/[0-9]/.test(password)) score += 1
    if (/[^A-Za-z0-9]/.test(password)) score += 1
    return score
  })()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirm) {
      setMismatch(true)
      return
    }
    setMismatch(false)
    try {
      await confirmReset({ token, password })
      if (email) await login({ email, password })
      navigate('/tree', { replace: true })
    } catch (_error) {
      // error is captured in hook state (confirmError) — no further handling needed
    }
  }

  if (!token) {
    return (
      <div
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.minH('screen'),
          cm.bgColor('surface-container-low'),
          cm.fontFamily('body'),
          cm.textColor('on-surface'),
          cm.position('relative'),
        )}
      >
        <main
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.flex1,
            cm.sp('p', 6),
          )}
        >
          <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'lg' }),
                cm.sp('p', 10),
                cm.textCenter,
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 10),
                cm.shadow('sm'),
              )}
            >
              <AuthBrandHeader />
              <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface'))}>
                {t(
                  'resetPassword.invalidLink',
                  {},
                  { defaultValue: 'This password reset link is invalid or has expired.' },
                )}
              </p>
              <div className={cm.cn(cm.flex({ justify: 'center', gap: 'lg' }), cm.textSize('sm'))}>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                  )}
                  style={{ color: BRAND_COLOR }}
                >
                  {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
                </Link>
                <Link
                  to="/forgot-password"
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                  )}
                  style={{ color: BRAND_COLOR }}
                >
                  {t('common.requestANewLink', {}, { defaultValue: 'Request a new link' })}
                </Link>
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('surface-container-low'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.position('relative'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('fixed'),
          cm.inset(0),
          cm.zIndex(-10),
          cm.overflow('hidden'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      >
        <div
          className={cm.cn(
            cm.w({ percent: 40 }),
            cm.h({ percent: 40 }),
            cm.cornerRadius('full'),
            cm.position('absolute'),
            cm.offset('top', { percent: -10 }),
            cm.offset('right', { percent: -10 }),
            cm.bgColor('primary', 10),
            cm.blur({ px: 120 }),
          )}
        />
        <div
          className={cm.cn(
            cm.w({ percent: 40 }),
            cm.h({ percent: 40 }),
            cm.cornerRadius('full'),
            cm.position('absolute'),
            cm.offset('bottom', { percent: -10 }),
            cm.offset('left', { percent: -10 }),
            cm.bgColor('secondary', 10),
            cm.blur({ px: 120 }),
          )}
        />
      </div>

      <main
        className={cm.cn(cm.flex({ align: 'center', justify: 'center' }), cm.flex1, cm.sp('p', 6))}
      >
        {/* Design layout: marketing aside beside the form card on lg+ */}
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w('full'),
            cm.maxW('6xl'),
          )}
        >
          <AuthAside variant="reset" />
          <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'xl' }),
                cm.sp('p', 10),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 10),
                cm.shadow('sm'),
              )}
            >
              <AuthBrandHeader />

              <div>
                <h2
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('bold'),
                    cm.textCenter,
                    cm.sp('mb', 1),
                  )}
                >
                  {t(
                    'auth.resetPassword.setNewPasswordShort',
                    {},
                    { defaultValue: 'Reset Master Passphrase' },
                  )}
                </h2>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textCenter,
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'resetPassword.subtitle',
                    {},
                    {
                      defaultValue:
                        'Enter your new credentials to securely restore access to your ancestral vault.',
                    },
                  )}
                </p>
              </div>

              <form
                className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(5))}
                onSubmit={handleSubmit}
              >
                <div>
                  <label
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.sp('mb', 2),
                      cm.display('block'),
                      cm.textSize({ rem: 0.6875 }),
                      cm.textColor('on-surface-variant'),
                      cm.letterSpacing({ em: 0.05 }),
                    )}
                    htmlFor="password"
                  >
                    {t('resetPassword.passwordLabel', {}, { defaultValue: 'NEW PASSWORD' })}
                  </label>
                  <input
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('py', 4),
                      cm.sp('px', 5),
                      cm.textSize('sm'),
                      cm.bgColor('surface-container-low'),
                      cm.borderStyle('none'),
                      cm.cornerRadius('xl'),
                      cm.textColor('on-surface'),
                      cm.when({ part: 'placeholder' }).textColor('outline'),
                      cm.when({ on: 'focus' }).ring(2),
                      cm.when({ on: 'focus' }).ringColor('primary', 20),
                      cm.transition('all'),
                    )}
                    id="password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  {password && (
                    <div className={cm.cn(cm.flex({ gap: 'xs' }), cm.sp('mt', 2))}>
                      {[0, 1, 2, 3].map((i) => (
                        <span
                          key={i}
                          className={cm.cn(cm.h(1), cm.flexFactor(1), cm.cornerRadius('full'))}
                          style={{
                            backgroundColor:
                              i < strength
                                ? strength >= 3
                                  ? 'var(--color-clinical-normal)'
                                  : strength === 2
                                    ? 'var(--color-clinical-caution)'
                                    : 'var(--color-clinical-abnormal)'
                                : 'var(--color-outline-variant)',
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.sp('mb', 2),
                      cm.display('block'),
                      cm.textSize({ rem: 0.6875 }),
                      cm.textColor('on-surface-variant'),
                      cm.letterSpacing({ em: 0.05 }),
                    )}
                    htmlFor="confirm"
                  >
                    {t('resetPassword.confirmLabel', {}, { defaultValue: 'CONFIRM NEW PASSWORD' })}
                  </label>
                  <input
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('py', 4),
                      cm.sp('px', 5),
                      cm.textSize('sm'),
                      cm.bgColor('surface-container-low'),
                      cm.borderStyle('none'),
                      cm.cornerRadius('xl'),
                      cm.textColor('on-surface'),
                      cm.when({ part: 'placeholder' }).textColor('outline'),
                      cm.when({ on: 'focus' }).ring(2),
                      cm.when({ on: 'focus' }).ringColor('primary', 20),
                      cm.transition('all'),
                    )}
                    id="confirm"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                  />
                </div>

                {(mismatch || confirmError) && (
                  <div
                    role="alert"
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.textSize('sm'),
                      cm.textCenter,
                      cm.bgColor('error-container'),
                      cm.textColor('on-error-container'),
                      cm.cornerRadius('xl'),
                    )}
                  >
                    {mismatch
                      ? t(
                          'auth.signup.passwordsDoNotMatchPeriod',
                          {},
                          { defaultValue: 'Passwords do not match.' },
                        )
                      : confirmError?.message}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={cm.cn(
                    cm.sp('py', 4),
                    cm.sp('mt', 2),
                    cm.textSize('base'),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('xl'),
                    cm.textColor('white'),
                    cm.when({ on: 'hover' }).shadow('lg'),
                    cm.when({ on: 'active' }).scale(95),
                    cm.transition('all'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                  style={{ background: submitGradient }}
                >
                  {isSubmitting
                    ? t('common.resettingEllipsis', {}, { defaultValue: 'Resetting…' })
                    : t('auth.resetPassword.button', {}, { defaultValue: 'Reset password' })}
                </button>
              </form>
            </div>

            <footer
              className={cm.cn(
                cm.sp('mt', 12),
                cm.flex({ direction: 'col', align: 'center' }),
                cm.gap(4),
              )}
            >
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textColor('foreground-tertiary'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t(
                  'resetPasswordFooter.trust',
                  {},
                  { defaultValue: 'Your family history, kept private' },
                )}
              </span>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.decorationThickness(2),
                    cm.underlineOffset(4),
                  )}
                  style={{ color: BRAND_COLOR }}
                >
                  {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
                </Link>
              </p>
            </footer>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
