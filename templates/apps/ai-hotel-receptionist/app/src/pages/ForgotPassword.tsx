import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AuthStatusPill, SwitchboardAuthShell } from '../components/SwitchboardAuthShell.js'

/**
 * Credential restoration — the Stitch forgot-password design: the reset form
 * card on the left (with the assurance bar beneath) and the operational
 * security rail on the right (duty protocol, high-trust testimonial,
 * acoustic & credential protocol, duty-desk support). Spec-pinned copy is
 * kept verbatim: #email, the /Send reset link/i submit that POSTs
 * /api/users/forgot-password, the "reset link is on its way" notice, and the
 * "Back to sign in" link.
 */
export function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const {
    requestStatus: status,
    requestError: error,
    requestReset: forgotPassword,
  } = usePasswordReset()
  const {
    fields: authFormFields,
    setField: setAuthFormField,
    clear: clearAuthForm,
  } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [sent, setSent] = useState(false)

  const isSending = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await forgotPassword({ email })
      clearAuthForm()
      setSent(true)
    } catch (_error) {
      /* Error tracked in hook state */
    }
  }

  const PROTOCOL_STEPS = [
    {
      key: 'dispatch',
      title: 'Encrypted Dispatch',
      body: '12-minute expiring cryptographic magic link sent to registered general manager contact and secondary audit mailbox.',
    },
    {
      key: 'handshake',
      title: 'Telephony Handshake',
      body: 'Optional voice verification code read by the autonomous night concierge to the desk phone extension.',
    },
    {
      key: 'ledger',
      title: 'Audit Ledger Logged',
      body: 'Zero-downtime key rotation recorded in your property\u2019s PCI-DSS compliant security folio with timestamped IP.',
    },
  ] as const

  const SECURITY_TRIO = [
    { icon: 'shield', key: 'pci', title: 'PCI-DSS Level 1', body: 'Tokenized' },
    { icon: 'password', key: 'zeroMaster', title: 'Zero Master', body: 'Storage Policy' },
    { icon: 'phonelink_ring', key: 'twoFa', title: 'Hardware 2FA', body: 'PBX Ring Ready' },
  ] as const

  const ASSURANCES = [
    { icon: 'verified_user', key: 'token', label: '256-Bit Hardware Token Rotation' },
    { icon: 'history_toggle_off', key: 'session', label: 'Session Invalidation: 12 Minutes' },
    { icon: 'key', key: 'footprint', label: 'Zero Master Password Footprint' },
  ] as const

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
      eyebrow={t('forgotPassword.eyebrow', {}, { defaultValue: 'Account recovery' })}
      heading={t(
        'forgotPassword.heading',
        {},
        { defaultValue: 'Restore access to your front desk switchboard.' },
      )}
      subheading={t(
        'forgotPassword.subheading',
        {},
        {
          defaultValue:
            'Enter your registered property work email or operator ID. We will dispatch an encrypted reset token and direct SMS verification to your property duty line.',
        },
      )}
      badge={
        <span
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.cornerRadius('default'),
            cm.bgColor('surface-container-low'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 60),
            cm.textColor('secondary'),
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
            <span className="material-symbols-outlined">lock_reset</span>
          </span>
          <span
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('semibold'),
              cm.letterSpacing('wider'),
              cm.textTransform('uppercase'),
            )}
          >
            {t(
              'forgotPassword.badge',
              {},
              { defaultValue: 'Credential restoration · Hardware 2FA verified' },
            )}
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
              cm.gap(1),
            )}
          >
            <span
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline'),
                cm.textSize({ px: 13 }),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('forgotPassword.rememberPrompt', {}, { defaultValue: 'Remember your password?' })}
            </span>
            <Link
              to="/login"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textColor('secondary'),
                cm.textDecoration('underline'),
                cm.decorationColor('outline-variant'),
                cm.underlineOffset(4),
                cm.transition('colors'),
              )}
            >
              {t('forgotPassword.signInLink', {}, { defaultValue: 'Sign In' })}
            </Link>
          </span>
        </>
      }
      footer={
        <Link
          to="/login"
          className={cm.cn(
            cm.sp('my', -2),
            cm.display('inline-block'),
            cm.sp('py', 2),
            cm.textColor('primary'),
            cm.fontWeight('bold'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
          data-mol-id="forgot-back-link"
        >
          {t('forgotPassword.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
        </Link>
      }
      aside={
        <>
          {/* Immediate duty protocol */}
          <div
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 60),
              cm.cornerRadius('xl'),
              cm.sp('p', 6),
              cm.when({ from: 'md' }).sp('p', 8),
              'sb-card-shadow',
            )}
          >
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.sp('pb', 4),
                cm.sp('mb', 5),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant', undefined, 40),
                cm.gap(2),
              )}
            >
              <h2 className={cm.cn('sb-serif', cm.textSize('xl'), cm.textColor('primary'))}>
                {t('forgotPassword.protocolTitle', {}, { defaultValue: 'Immediate Duty Protocol' })}
              </h2>
              <span
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.bgColor('surface-container'),
                  cm.sp('px', 2),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('default'),
                  cm.textColor('on-surface-variant'),
                  cm.whiteSpace('nowrap'),
                )}
              >
                {t('forgotPassword.sla', {}, { defaultValue: 'SLA < 90s' })}
              </span>
            </div>
            <ol
              className={cm.cn(
                cm.position('relative'),
                cm.borderWidth(undefined, 'left'),
                cm.borderColor('outline-variant', undefined, 60),
                cm.sp('ml', 2),
                cm.spaceBetween(6, 'vertical'),
              )}
            >
              {PROTOCOL_STEPS.map((step, i) => (
                <li key={step.key} className={cm.cn(cm.sp('ml', 6))}>
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('left', -3),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.w(6),
                      cm.h(6),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface-container-lowest'),
                      cm.borderWidth(),
                      cm.borderColor('secondary'),
                      cm.textColor('secondary'),
                      cm.textSize({ px: 11 }),
                      cm.fontWeight('semibold'),
                    )}
                    aria-hidden="true"
                  >
                    {i + 1}
                  </span>
                  <h3
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('primary'),
                      cm.sp('mb', 1),
                    )}
                  >
                    {t(`forgotPassword.steps.${step.key}.title`, {}, { defaultValue: step.title })}
                  </h3>
                  <p className={cm.cn(cm.textSize({ px: 13 }), cm.textColor('on-surface-variant'))}>
                    {t(`forgotPassword.steps.${step.key}.body`, {}, { defaultValue: step.body })}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          {/* High-trust testimonial */}
          <div
            className={cm.cn(
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 60),
              cm.cornerRadius('xl'),
              cm.sp('p', 6),
              cm.when({ from: 'md' }).sp('p', 7),
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
          >
            <span
              className={cm.cn(
                'sb-icon',
                cm.display('flex'),
                cm.h(16),
                cm.w(16),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.position('absolute'),
                cm.offset('right', -3),
                cm.offset('bottom', -3),
                cm.textColor('surface-container-high'),
                cm.textSize('6xl'),
                cm.pointerEvents('none'),
                cm.userSelect('none'),
              )}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined">format_quote</span>
            </span>
            <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
              <p
                className={cm.cn(
                  'sb-serif',
                  cm.textSize('lg'),
                  cm.italic,
                  cm.textColor('primary'),
                  cm.lineHeight('relaxed'),
                  cm.sp('mb', 4),
                )}
              >
                {t(
                  'forgotPassword.quote',
                  {},
                  {
                    defaultValue:
                      '“During a midnight front desk handover, Switchboard emergency recovery restored our ledger link in under two minutes without waking the general manager.”',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(3),
                  cm.sp('pt', 3),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('outline-variant', undefined, 40),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w(8),
                    cm.h(8),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary-container'),
                    cm.textColor('surface-bright'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('semibold'),
                  )}
                  aria-hidden="true"
                >
                  AG
                </div>
                <div>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('primary'),
                    )}
                  >
                    {t('forgotPassword.quoteName', {}, { defaultValue: 'Antoine Giraud' })}
                  </p>
                  <p className={cm.cn(cm.textSize({ px: 13 }), cm.textColor('on-surface-variant'))}>
                    {t(
                      'forgotPassword.quoteRole',
                      {},
                      {
                        defaultValue:
                          'General Manager, Hôtel Saint-Germain Grand (68 rooms, Paris)',
                      },
                    )}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Acoustic & credential protocol */}
          <div
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 60),
              cm.cornerRadius('xl'),
              cm.sp('p', 6),
              'sb-card-shadow',
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.letterSpacing('wider'),
                cm.textTransform('uppercase'),
                cm.sp('mb', 3),
              )}
            >
              {t(
                'forgotPassword.securityTitle',
                {},
                { defaultValue: 'Acoustic & Credential Protocol' },
              )}
            </h3>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(3),
                cm.gap(2.5),
              )}
            >
              {SECURITY_TRIO.map((item) => (
                <div
                  key={item.key}
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.bgColor('surface-container-low'),
                    cm.cornerRadius('default'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 60),
                    cm.textAlign('center'),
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
                      cm.sp('mx', 'auto'),
                      cm.sp('mb', 1),
                    )}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined">{item.icon}</span>
                  </span>
                  <span
                    className={cm.cn(
                      cm.display('block'),
                      cm.textSize({ px: 11 }),
                      cm.fontWeight('semibold'),
                      cm.textColor('primary'),
                      cm.lineHeight('tight'),
                    )}
                  >
                    {t(
                      `forgotPassword.security.${item.key}.title`,
                      {},
                      { defaultValue: item.title },
                    )}
                  </span>
                  <span
                    className={cm.cn(
                      cm.display('block'),
                      cm.textSize({ px: 11 }),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(`forgotPassword.security.${item.key}.body`, {}, { defaultValue: item.body })}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Duty desk support */}
          <div
            className={cm.cn(
              cm.sp('p', 5),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('secondary', undefined, 30),
              cm.bgColor('surface-container-low'),
              'sb-card-shadow',
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('between'),
              cm.gap(4),
            )}
          >
            <div className={cm.cn(cm.display('flex'), cm.alignItems('start'), cm.gap(3))}>
              <div
                className={cm.cn(
                  'sb-icon',
                  cm.display('flex'),
                  cm.h(10),
                  cm.w(10),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.cornerRadius('default'),
                  cm.bgColor('secondary', 10),
                  cm.textColor('secondary'),
                  cm.flexShrink(0),
                )}
                aria-hidden="true"
              >
                <span className="material-symbols-outlined">headset_mic</span>
              </div>
              <div>
                <h4
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor('primary'),
                  )}
                >
                  {t(
                    'forgotPassword.supportTitle',
                    {},
                    { defaultValue: 'Duty Auditor Support Hotline' },
                  )}
                </h4>
                <p className={cm.cn(cm.textSize({ px: 13 }), cm.textColor('on-surface-variant'))}>
                  {t(
                    'forgotPassword.supportBody',
                    {},
                    {
                      defaultValue:
                        'Available 24/7 for shift supervisor emergency phone bypass authorization.',
                    },
                  )}
                </p>
              </div>
            </div>
            <Link
              to="/#demo-simulator"
              className={cm.cn(
                cm.flexShrink(0),
                cm.sp('px', 3.5),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('secondary'),
                cm.textColor('primary'),
                cm.textSize({ px: 13 }),
                cm.fontWeight('semibold'),
                cm.when({ on: 'hover' }).bgColor('secondary', 10),
                cm.transition('colors'),
              )}
            >
              {t('forgotPassword.contactDispatch', {}, { defaultValue: 'Contact Dispatch' })}
            </Link>
          </div>
        </>
      }
    >
      {sent ? (
        <p
          data-mol-id="forgot-sent-notice"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('success', 10),
            cm.textColor('success'),
            cm.borderWidth(),
            cm.borderColor('success', undefined, 30),
          )}
        >
          {t(
            'forgotPassword.sentNotice',
            {},
            { defaultValue: 'If that address has an account, a reset link is on its way.' },
          )}
        </p>
      ) : (
        <form
          onSubmit={handleSubmit}
          className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}
          aria-label={t(
            'forgotPassword.formLabel',
            {},
            { defaultValue: 'Request reset link form' },
          )}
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
              {t('forgotPassword.emailLabel', {}, { defaultValue: 'Work Email or Operator ID' })}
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
                <span className="material-symbols-outlined">mail</span>
              </span>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
                data-mol-id="forgot-email"
                placeholder={t(
                  'auth.passwordPlaceholderEmail',
                  {},
                  { defaultValue: 'you@example.com' },
                )}
                className={cm.cn(fieldClass, cm.sp('pl', 10), cm.sp('pr', 4), cm.sp('py', 3))}
              />
            </div>
          </label>

          {error ? (
            <p
              data-mol-id="forgot-error"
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
            disabled={isSending}
            data-mol-id="forgot-submit"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.flex({ align: 'center', gap: 'sm', justify: 'center' }),
              cm.w('full'),
              cm.cornerRadius('lg'),
              cm.bgColor('primary'),
              cm.textColor('surface-bright'),
              cm.when({ on: 'hover' }).bgColor('primary-container'),
              cm.transition('all'),
              cm.duration(150),
              cm.borderWidth(),
              cm.borderColor('primary'),
              cm.shadow('sm'),
              cm.when({ on: 'disabled' }).opacity(60),
              cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
            )}
          >
            {isSending
              ? t('forgotPassword.sendingEllipsis', {}, { defaultValue: 'Sending…' })
              : t(
                  'forgotPassword.sendResetLink',
                  {},
                  { defaultValue: 'Send reset link & security PIN' },
                )}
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

          {/* Micro assurance bar */}
          <div
            className={cm.cn(
              cm.sp('pt', 4),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.display('flex'),
              cm.flexWrap('wrap'),
              cm.alignItems('center'),
              cm.justifyContent('between'),
              cm.gap(3),
              cm.textColor('on-surface-variant'),
            )}
          >
            {ASSURANCES.map((a) => (
              <span
                key={a.key}
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.textSize({ px: 11 }),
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
                    cm.textColor('secondary'),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">{a.icon}</span>
                </span>
                {t(`forgotPassword.assurances.${a.key}`, {}, { defaultValue: a.label })}
              </span>
            ))}
          </div>
        </form>
      )}
    </SwitchboardAuthShell>
  )
}
