import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE, BRAND_COLOR } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const SURFACE_DARK = 'var(--color-background)'
const PANEL = 'var(--color-surface)'
const INPUT_BG = 'var(--color-input-background)'
const BORDER = 'var(--color-border)'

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
  const [submitted, setSubmitted] = useState(false)

  const isSubmitting = requestStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await requestReset({ email })
      setSubmitted(true)
    } catch (_error) {
      // Error tracked in hook state via requestError — no additional handling needed.
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.position('relative'),
        cm.fontFamily('body'),
        cm.overflow('hidden'),
      )}
      style={{ backgroundColor: SURFACE_DARK, color: 'var(--color-text)' }}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.zIndex(-10),
          cm.pointerEvents('none'),
        )}
        style={{
          backgroundImage:
            'linear-gradient(color-mix(in srgb, var(--color-on-background) 3.5%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--color-on-background) 3.5%, transparent) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', '1/4'),
          cm.offset('left', '1/2'),
          cm.translateX('-1/2'),
          cm.zIndex(-10),
          cm.w({ rem: 60 }),
          cm.h({ rem: 60 }),
          cm.cornerRadius('full'),
          cm.pointerEvents('none'),
        )}
        style={{ background: BRAND_COLOR, filter: 'blur(140px)', opacity: 0.1 }}
        aria-hidden="true"
      />

      <main
        className={cm.cn(cm.flex({ align: 'center', justify: 'center' }), cm.flex1, cm.sp('p', 6))}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
          <header className={cm.cn(cm.textAlign('center'), cm.sp('mb', 6))}>
            <div className={cm.cn(cm.sp('mb', 4))}>
              <div
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                )}
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-primary) 10%, transparent)',
                  border: '1px solid color-mix(in srgb, var(--color-primary) 30%, transparent)',
                }}
              >
                <span
                  className={cm.cn(
                    cm.h(1.5),
                    cm.w(1.5),
                    cm.cornerRadius('full'),
                    cm.animation('pulse'),
                  )}
                  style={{ backgroundColor: BRAND_COLOR }}
                  aria-hidden="true"
                />
                <span
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                  style={{ color: BRAND_COLOR }}
                >
                  {t('forgotPassword.statusBadge', {}, { defaultValue: 'reset · secure tunnel' })}
                </span>
              </div>
            </div>
            <h1 className={cm.cn(cm.flex({ justify: 'center' }))}>
              <BrandWordmark as="span" size="lg" />
            </h1>
            <p
              className={cm.cn(cm.sp('mt', 1), cm.fontFamily('mono'), cm.textSize('xs'))}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              <span className={cm.cn(cm.opacity(60))}>v3.1.0 · </span>
              {APP_TAGLINE}
            </p>
          </header>

          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'lg' }),
              cm.sp('p', 8),
              cm.cornerRadius('xl'),
            )}
            style={{
              backgroundColor: PANEL,
              border: `1px solid ${BORDER}`,
              boxShadow: '0 30px 80px -30px rgba(0, 0, 0, 0.7)',
            }}
          >
            <div>
              <h2
                className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}
                style={{ color: 'var(--color-text)' }}
              >
                {t(
                  'forgotPassword.resetTerminalHeading',
                  {},
                  { defaultValue: 'Reset Terminal Access' },
                )}
              </h2>
              <p
                className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'))}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {t(
                  'auth.forgotPassword.enterEmailDescription',
                  {},
                  { defaultValue: 'Enter your email and we will send you a reset link.' },
                )}
              </p>
            </div>

            {submitted ? (
              <div
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 4),
                  cm.textSize('sm'),
                  cm.cornerRadius('md'),
                  cm.textAlign('center'),
                )}
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-primary) 10%, transparent)',
                  border: '1px solid color-mix(in srgb, var(--color-primary) 40%, transparent)',
                  color: 'var(--color-primary-light)',
                }}
                role="status"
                data-mol-id="forgot-success"
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize('2xl'),
                    cm.sp('mb', 2),
                    cm.display('block'),
                  )}
                  aria-hidden="true"
                >
                  mark_email_read
                </span>
                {t(
                  'forgotPassword.success',
                  {},
                  {
                    defaultValue:
                      'If an account exists for that email, a reset link is on its way. Check your inbox.',
                  },
                )}
              </div>
            ) : (
              <form
                className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(5))}
                onSubmit={handleSubmit}
              >
                <div>
                  <label
                    className={cm.cn(
                      cm.display('block'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.sp('mb', 2),
                      cm.fontFamily('mono'),
                    )}
                    style={{ color: 'var(--color-text-secondary)' }}
                    htmlFor="email"
                  >
                    {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder={t(
                      'auth.passwordPlaceholderEmail',
                      {},
                      { defaultValue: 'you@example.com' },
                    )}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('py', 3),
                      cm.sp('px', 4),
                      cm.textSize('sm'),
                      cm.cornerRadius('md'),
                      cm.fontFamily('mono'),
                      cm.transition('colors'),
                    )}
                    style={{
                      backgroundColor: INPUT_BG,
                      border: `1px solid ${BORDER}`,
                      color: 'var(--color-text)',
                    }}
                    data-mol-id="forgot-email"
                  />
                </div>

                {requestError && (
                  <div
                    data-mol-id="forgot-error"
                    role="alert"
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.textSize('sm'),
                      cm.cornerRadius('md'),
                      cm.textAlign('center'),
                    )}
                    style={{
                      backgroundColor: 'var(--color-severity-critical-light)',
                      border: '1px solid var(--color-severity-critical)',
                      color: 'var(--color-severity-critical)',
                    }}
                  >
                    {requestError.message}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={cm.cn(
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.cornerRadius('md'),
                    cm.fontFamily('mono'),
                    cm.fontWeight('bold'),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                  style={{
                    backgroundColor: BRAND_COLOR,
                    color: 'var(--color-on-primary)',
                    boxShadow:
                      '0 12px 28px -12px color-mix(in srgb, var(--color-primary) 60%, transparent)',
                  }}
                  data-mol-id="forgot-submit"
                >
                  {isSubmitting
                    ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                    : t(
                        'auth.forgotPassword.sendResetLink',
                        {},
                        { defaultValue: 'Send reset link' },
                      )}
                </button>
              </form>
            )}
          </div>

          <footer
            className={cm.cn(cm.sp('mt', 6), cm.textAlign('center'), cm.textSize('sm'))}
            style={{ color: 'var(--color-text-secondary)' }}
          >
            <Link
              to="/login"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.fontWeight('bold'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
              style={{ color: BRAND_COLOR }}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_back
              </span>
              {t('auth.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
            </Link>
          </footer>
        </div>
      </main>
    </div>
  )
}
