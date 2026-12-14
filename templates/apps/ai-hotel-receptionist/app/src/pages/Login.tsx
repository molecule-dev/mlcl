import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useIsAuthenticated, useLogin, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { AuthStatusPill, SwitchboardAuthShell } from '../components/SwitchboardAuthShell.js'

/**
 * Operator sign-in — the Stitch login design: a high-trust terminal card on
 * the left (credential form + real OAuth entry points) and a live
 * telephony/security proof rail on the right. Spec-pinned copy is kept
 * verbatim: #email/#password ids, the Forgot link, the "Create an account"
 * link, and the /Sign in/i submit that POSTs /api/users/log-in.
 */
export function Login() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/dashboard'
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate(from, { replace: true })
  }, [isAuthenticated, navigate, from])
  const { status, error, login } = useLogin()
  // Cross-view auth form persistence (email shared across Login/Signup/
  // Forgot/Reset, cleared on success) via the shared @molecule hook.
  const {
    fields: authFormFields,
    setField: setAuthFormField,
    clear: clearAuthForm,
  } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await login({ email, password })
      clearAuthForm()
      navigate(from, { replace: true })
    } catch (_error) {
      /* Error tracked in hook state */
    }
  }

  const isLoggingIn = status === 'pending'

  const fieldClass = cm.cn(
    cm.w('full'),
    cm.bgColor('surface-container-lowest'),
    cm.borderWidth(),
    cm.borderColor('outline-variant'),
    cm.cornerRadius('lg'),
    cm.textColor('primary'),
    cm.textSize('sm'),
    cm.outline('none'),
    cm.transition('colors'),
    cm.when({ on: 'focus' }).borderColor('primary'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringColor('secondary', 30),
  )

  return (
    <SwitchboardAuthShell
      eyebrow={t('login.eyebrow', {}, { defaultValue: 'Staff sign in' })}
      heading={t('login.heading', {}, { defaultValue: 'Welcome back to your front desk.' })}
      subheading={t(
        'login.subheading',
        {},
        {
          defaultValue:
            'Sign in to manage autonomous voice lines, PMS ledger sync, and overnight audio logs.',
        },
      )}
      badge={
        <span
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('px', 2.5),
            cm.sp('py', 1),
            cm.cornerRadius('default'),
            cm.bgColor('surface-container-low'),
            cm.textColor('secondary'),
            cm.borderWidth(),
            cm.borderColor('secondary', undefined, 30),
          )}
        >
          <span
            className={cm.cn(
              'sb-icon',
              cm.display('flex'),
              cm.h(4),
              cm.w(4),
              cm.alignItems('center'),
              cm.justifyContent('center'),
            )}
            aria-hidden="true"
          >
            <span className="material-symbols-outlined">verified_user</span>
          </span>
          <span
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.letterSpacing('wider'),
              cm.textTransform('uppercase'),
              cm.fontWeight('semibold'),
            )}
          >
            {t('login.badge', {}, { defaultValue: 'High-Trust Terminal' })}
          </span>
        </span>
      }
      headerAside={
        <>
          <AuthStatusPill />
          <span
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
              cm.alignItems('center'),
              cm.gap(2),
            )}
          >
            <span
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
                cm.textSize({ px: 13 }),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'login.needAccount',
                { appName: APP_NAME },
                { defaultValue: 'Need an operator account?' },
              )}
            </span>
            <Link
              to="/signup"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textColor('secondary'),
                cm.textDecoration('underline'),
                cm.underlineOffset(4),
                cm.transition('colors'),
              )}
            >
              {t('login.requestAccess', {}, { defaultValue: 'Request Access' })}
            </Link>
          </span>
        </>
      }
      footer={
        <>
          <span className={cm.textColor('on-surface-variant')}>
            {t(
              'login.noAccount',
              { appName: APP_NAME },
              { defaultValue: 'New to {{appName}}?' },
            )}{' '}
          </span>
          <Link
            to="/signup"
            className={cm.cn(
              cm.sp('my', -2),
              cm.display('inline-block'),
              cm.sp('py', 2),
              cm.textColor('primary'),
              cm.fontWeight('bold'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
            data-mol-id="login-signup-link"
          >
            {t('login.signupLink', {}, { defaultValue: 'Create an account' })}
          </Link>
        </>
      }
      aside={
        <>
          {/* Live autonomous telephony card */}
          <div
            className={cm.cn(
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 50),
              cm.cornerRadius('xl'),
              cm.sp('p', 6),
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
            data-mol-id="login-live-telephony"
          >
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.sp('pb', 4),
                cm.sp('mb', 4),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant', undefined, 40),
                cm.gap(2),
              )}
            >
              <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                <span
                  className={cm.cn(
                    'sb-icon',
                    cm.display('flex'),
                    cm.h(4),
                    cm.w(4),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.textColor('secondary'),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">ring_volume</span>
                </span>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('semibold'),
                    cm.textColor('primary'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wide'),
                  )}
                >
                  {t('login.liveTelephony', {}, { defaultValue: 'Live Autonomous Telephony' })}
                </span>
              </div>
              <span
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.sp('px', 2),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('default'),
                  cm.bgColor('surface-container'),
                  cm.textColor('primary'),
                  cm.fontFamily('mono'),
                  cm.whiteSpace('nowrap'),
                )}
              >
                {t('login.activeLines', {}, { defaultValue: '38 Active Lines' })}
              </span>
            </div>

            {/* Real-time night call widget */}
            <div
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 60),
                cm.sp('p', 4),
                'sb-card-shadow',
                cm.sp('mb', 4),
              )}
            >
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('between'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mb', 2.5),
                  cm.gap(2),
                )}
              >
                <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 13 }),
                      cm.fontWeight('semibold'),
                      cm.textColor('primary'),
                    )}
                  >
                    {t('login.callHotel', {}, { defaultValue: 'Le Saint-Germain Grand' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.bgColor('surface-container'),
                      cm.sp('px', 1.5),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('default'),
                      cm.textColor('primary'),
                    )}
                  >
                    FR
                  </span>
                </div>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.textColor('on-surface-variant'),
                    cm.whiteSpace('nowrap'),
                  )}
                >
                  {t('login.callTime', {}, { defaultValue: '02:14 AM CEST' })}
                </span>
              </div>
              {/* Waveform activity */}
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.sp('my', 3),
                  cm.sp('px', 2),
                  cm.sp('py', 1.5),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('default'),
                )}
                aria-hidden="true"
              >
                {(
                  [
                    'sb-wave-bar-1',
                    'sb-wave-bar-2',
                    'sb-wave-bar-3',
                    'sb-wave-bar-4',
                    'sb-wave-bar-1',
                    'sb-wave-bar-2',
                    'sb-wave-bar-3',
                    'sb-wave-bar-4',
                  ] as const
                ).map((barClass, i) => (
                  <div
                    key={i}
                    className={cm.cn(
                      'sb-wave-bar',
                      barClass,
                      cm.h(4),
                      cm.w(1),
                      cm.bgColor('secondary'),
                      cm.cornerRadius('full'),
                    )}
                  />
                ))}
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.textColor('on-surface-variant'),
                    cm.sp('ml', 2),
                  )}
                >
                  {t(
                    'login.audioChannel',
                    {},
                    { defaultValue: 'Audio Channel: French (Native Accent)' },
                  )}
                </span>
              </div>
              <p
                className={cm.cn(
                  cm.textSize({ px: 13 }),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                <strong className={cm.cn(cm.textColor('primary'), cm.fontWeight('medium'))}>
                  {t('login.resolutionLabel', {}, { defaultValue: 'Resolution:' })}
                </strong>{' '}
                {t(
                  'login.resolutionBody',
                  {},
                  {
                    defaultValue:
                      'Suite Couronne late check-in request handled autonomously. Keycode dispatched via SMS & Opera PMS room folio ledger updated.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.sp('mt', 3),
                  cm.sp('pt', 2.5),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('between'),
                  cm.textSize({ px: 11 }),
                  cm.gap(2),
                )}
              >
                <span className={cm.cn(cm.textColor('secondary'), cm.fontWeight('medium'))}>
                  {t('login.confidence', {}, { defaultValue: 'Confidence: 99.4%' })}
                </span>
                <span className={cm.cn(cm.textColor('on-surface-variant'), cm.textAlign('right'))}>
                  {t('login.noEscalation', {}, { defaultValue: 'Zero Human Escalation Required' })}
                </span>
              </div>
            </div>

            {/* Hotelier quote */}
            <div
              className={cm.cn(
                cm.sp('p', 4),
                cm.cornerRadius('lg'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
              )}
            >
              <p
                className={cm.cn(
                  'sb-serif',
                  cm.textSize('lg'),
                  cm.italic,
                  cm.textColor('primary'),
                  cm.lineHeight('snug'),
                )}
              >
                {t(
                  'login.quote',
                  {},
                  {
                    defaultValue:
                      '“Switchboard gives our front desk their evenings back. Not a single overnight call is lost.”',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.sp('mt', 3),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(3),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w(7),
                    cm.h(7),
                    cm.cornerRadius('full'),
                    cm.bgColor('secondary', 20),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.textColor('secondary'),
                    cm.fontWeight('bold'),
                    cm.textSize({ px: 11 }),
                  )}
                  aria-hidden="true"
                >
                  AG
                </div>
                <div>
                  <span
                    className={cm.cn(
                      cm.display('block'),
                      cm.textSize({ px: 13 }),
                      cm.fontWeight('semibold'),
                      cm.textColor('primary'),
                      cm.lineHeight('tight'),
                    )}
                  >
                    {t('login.quoteName', {}, { defaultValue: 'Antoine Giraud' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.display('block'),
                      cm.textSize({ px: 11 }),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'login.quoteRole',
                      {},
                      { defaultValue: 'General Manager, Hôtel Marais Monceau' },
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Compliance & security badges */}
          <div
            className={cm.cn(
              cm.sp('p', 5),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface-container-lowest'),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(3),
            )}
          >
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.textColor('primary'),
              )}
            >
              <span
                className={cm.cn(
                  'sb-icon',
                  cm.display('flex'),
                  cm.h(5),
                  cm.w(5),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textColor('secondary'),
                )}
                aria-hidden="true"
              >
                <span className="material-symbols-outlined">security</span>
              </span>
              <span className={cm.cn(cm.textSize({ px: 13 }), cm.fontWeight('semibold'))}>
                {t(
                  'login.securityTitle',
                  {},
                  { defaultValue: 'Hospitality-Grade Security Protocol' },
                )}
              </span>
            </div>
            <p className={cm.cn(cm.textSize({ px: 13 }), cm.textColor('on-surface-variant'))}>
              {t(
                'login.securityBody',
                {},
                {
                  defaultValue:
                    'All overnight guest voice streams are transcribed in RAM with zero unencrypted audio storage. Directly integrated with PMS keycard systems.',
                },
              )}
            </p>
            <div
              className={cm.cn(cm.display('flex'), cm.flexWrap('wrap'), cm.gap(2), cm.sp('pt', 1))}
            >
              {['PCI-DSS Level 1', 'GDPR & CCPA Compliant', '256-bit AES Audio Vault'].map(
                (badge, i) => (
                  <span
                    key={badge}
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.cornerRadius('default'),
                      cm.bgColor('surface-container'),
                      cm.textColor('on-surface-variant'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 30),
                    )}
                  >
                    {t(
                      `login.compliance.${i}`,
                      {},
                      {
                        defaultValue: badge,
                      },
                    )}
                  </span>
                ),
              )}
            </div>
          </div>

          {/* Need help box */}
          <div
            className={cm.cn(
              cm.sp('p', 4),
              cm.cornerRadius('lg'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('between'),
              cm.gap(3),
            )}
          >
            <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(3))}>
              <span
                className={cm.cn(
                  'sb-icon',
                  cm.display('flex'),
                  cm.h(5),
                  cm.w(5),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textColor('on-surface-variant'),
                )}
                aria-hidden="true"
              >
                <span className="material-symbols-outlined">support_agent</span>
              </span>
              <div>
                <span
                  className={cm.cn(
                    cm.display('block'),
                    cm.textSize({ px: 13 }),
                    cm.fontWeight('semibold'),
                    cm.textColor('primary'),
                    cm.lineHeight('snug'),
                  )}
                >
                  {t('login.helpTitle', {}, { defaultValue: 'Night Auditor Duty Hotline' })}
                </span>
                <span
                  className={cm.cn(
                    cm.display('block'),
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('login.helpBody', {}, { defaultValue: '24/7 dedicated engineering support' })}
                </span>
              </div>
            </div>
            <Link
              to="/#demo-simulator"
              className={cm.cn(
                cm.flexShrink(0),
                cm.textSize({ px: 11 }),
                cm.sp('px', 3),
                cm.sp('py', 1.5),
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'hover' }).borderColor('primary'),
                cm.textColor('primary'),
                cm.bgColor('surface-container-lowest'),
                cm.transition('colors'),
              )}
            >
              {t('login.contactDesk', {}, { defaultValue: 'Contact Desk' })}
            </Link>
          </div>
        </>
      }
    >
      <form
        onSubmit={handleSubmit}
        className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}
        aria-label={t('login.formLabel', {}, { defaultValue: 'Sign in form' })}
      >
        <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('login.emailLabel', {}, { defaultValue: 'Work Email / Operator ID' })}
          </span>
          <div className={cm.cn(cm.position('relative'))}>
            <span
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('left', 3),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                'sb-icon',
                cm.display('flex'),
                cm.h(4),
                cm.w(4),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.textColor('on-surface-variant'),
                cm.pointerEvents('none'),
              )}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined">badge</span>
            </span>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              data-mol-id="login-email"
              placeholder={t(
                'auth.passwordPlaceholderEmail',
                {},
                { defaultValue: 'you@example.com' },
              )}
              className={cm.cn(fieldClass, cm.sp('pl', 10), cm.sp('pr', 4), cm.sp('py', 2.5))}
            />
          </div>
        </label>
        <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <div className={cm.flex({ align: 'center', justify: 'between' })}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('login.passwordLabel', {}, { defaultValue: 'Operator Security Password' })}
            </span>
            <Link
              to="/forgot-password"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.sp('my', -2),
                cm.display('inline-block'),
                cm.sp('py', 2),
                cm.textColor('secondary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
              data-mol-id="login-forgot-link"
            >
              {t('login.forgotLink', {}, { defaultValue: 'Forgot password?' })}
            </Link>
          </div>
          <div className={cm.cn(cm.position('relative'))}>
            <span
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('left', 3),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                'sb-icon',
                cm.display('flex'),
                cm.h(4),
                cm.w(4),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.textColor('on-surface-variant'),
                cm.pointerEvents('none'),
              )}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined">lock</span>
            </span>
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              data-mol-id="login-password"
              placeholder={t('auth.passwordMask', {}, { defaultValue: '••••••••' })}
              className={cm.cn(fieldClass, cm.sp('pl', 10), cm.sp('pr', 10), cm.sp('py', 2.5))}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={
                showPassword
                  ? t('login.hidePassword', {}, { defaultValue: 'Hide password' })
                  : t('login.showPassword', {}, { defaultValue: 'Show password' })
              }
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', 2),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                'sb-icon',
                cm.display('flex'),
                cm.h(8),
                cm.w(8),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              <span className="material-symbols-outlined">
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </label>

        {error ? (
          <p
            data-mol-id="login-error"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('error', 10),
              cm.textColor('error'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 30),
            )}
          >
            {error.message}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isLoggingIn}
          data-mol-id="login-submit"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('semibold'),
            cm.flex({ align: 'center', gap: 'sm', justify: 'center' }),
            cm.w('full'),
            cm.cornerRadius('lg'),
            cm.bgColor('primary-container'),
            cm.textColor('on-primary-container'),
            cm.when({ on: 'hover' }).bgColor('primary'),
            cm.when({ on: 'hover' }).textColor('on-primary'),
            cm.transition('colors'),
            cm.borderWidth(),
            cm.borderColor('primary-container'),
            cm.shadow('sm'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          {isLoggingIn
            ? t('common.signingInEllipsis', {}, { defaultValue: 'Signing in…' })
            : t('login.submit', {}, { defaultValue: 'Sign in to Switchboard' })}
          <span
            className={cm.cn(
              'sb-icon',
              cm.display('flex'),
              cm.h(4),
              cm.w(4),
              cm.alignItems('center'),
              cm.justifyContent('center'),
            )}
            aria-hidden="true"
          >
            <span className="material-symbols-outlined">arrow_forward</span>
          </span>
        </button>
      </form>

      <OAuthButtons />
    </SwitchboardAuthShell>
  )
}
