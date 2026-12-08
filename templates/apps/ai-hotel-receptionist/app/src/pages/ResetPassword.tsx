import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { useConsumedSearchParam } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { AuthStatusPill, SwitchboardAuthShell } from '../components/SwitchboardAuthShell.js'

/**
 * Credential update — the Stitch reset-password design: the security form
 * card (new password + live strength checklist + confirm) on the left and
 * the credential-protocol rail on the right. Spec-pinned copy is kept
 * verbatim: #password/#confirmPassword ids, the disabled-without-token
 * /Reset password/i submit, the "Passwords do not match" inline flag, and
 * the "Back to sign in" link.
 */
export function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const {
    confirmStatus: status,
    confirmError: error,
    confirmReset: resetPassword,
  } = usePasswordReset()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [mismatch, setMismatch] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const [token] = useConsumedSearchParam('token')
  const isResetting = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirm) {
      setMismatch(true)
      return
    }
    setMismatch(false)
    try {
      await resetPassword({ token, password })
      navigate('/login', { replace: true })
    } catch (_error) {
      /* Error tracked in hook state */
    }
  }

  // Live strength checklist — the design's entropy-assessment card, wired to
  // the actual field value instead of a static mock.
  const criteria = [
    {
      key: 'length',
      label: 'Minimum 12 characters',
      met: password.length >= 12,
    },
    {
      key: 'case',
      label: 'Uppercase & lowercase glyphs',
      met: /[a-z]/.test(password) && /[A-Z]/.test(password),
    },
    {
      key: 'numeric',
      label: 'Numeric or acoustic sequence',
      met: /\d/.test(password) || /[^A-Za-z0-9]/.test(password),
    },
    {
      key: 'match',
      label: 'Both entries match',
      met: password.length > 0 && password === confirm,
    },
  ]
  const metCount = criteria.filter((c) => c.met).length

  const PROTOCOL_STEPS = [
    {
      key: 'rotation',
      title: 'Key Rotation Handshake',
      body: 'Instant synchronization with active Opera Cloud, Mews, or Cloudbeds ledger locks without disrupting ongoing reservations.',
    },
    {
      key: 'verification',
      title: 'Telephony Line Verification',
      body: 'Hardware 2FA ring sent to desk extension to acknowledge shift credential change before guest caller transfer activation.',
    },
    {
      key: 'ledger',
      title: 'Immutable Audit Ledger',
      body: 'Cryptographically logged under PCI-DSS Level 1 hotel compliance with operator IP, device fingerprint, and physical timestamp.',
    },
  ] as const

  const STANDARDS = [
    {
      icon: 'policy',
      key: 'pci',
      title: 'PCI-DSS Level 1 (Tokenized)',
      body: 'Cardholder vault stays sealed during reset',
    },
    {
      icon: 'key_off',
      key: 'zeroMaster',
      title: 'Zero Master Storage Policy',
      body: 'No central admin plaintext access',
    },
    {
      icon: 'ring_volume',
      key: 'twoFa',
      title: 'Hardware 2FA (PBX Ring Ready)',
      body: 'Desk phone audible confirmation token',
    },
  ] as const

  const TRUST_TAGS = [
    { icon: 'lock_reset', key: 'rotation', label: '256-Bit Token Rotation' },
    { icon: 'timer', key: 'invalidation', label: 'Session Invalidation: 12m' },
    { icon: 'fingerprint', key: 'footprint', label: 'Zero Master Footprint' },
  ] as const

  const fieldClass = cm.cn(
    cm.w('full'),
    cm.bgColor('surface-container-lowest'),
    cm.borderWidth(),
    cm.borderColor('outline-variant'),
    cm.cornerRadius('default'),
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
      eyebrow={t('resetPassword.eyebrow', {}, { defaultValue: 'Account recovery' })}
      heading={t(
        'resetPassword.heading',
        {},
        { defaultValue: 'Set new operator security password.' },
      )}
      subheading={t(
        'resetPassword.subheading',
        {},
        {
          defaultValue:
            'Establish a new high-trust passkey for your front desk workstation and PMS integration folio.',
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
            cm.bgColor('secondary-fixed', 30),
            cm.borderWidth(),
            cm.borderColor('secondary', undefined, 20),
            cm.textColor('on-secondary-fixed'),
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
              cm.fontWeight('semibold'),
              cm.letterSpacing('wider'),
              cm.textTransform('uppercase'),
            )}
          >
            {t(
              'resetPassword.badge',
              {},
              { defaultValue: 'Credential update · Hardware 2FA authorized' },
            )}
          </span>
        </span>
      }
      headerAside={
        <>
          <AuthStatusPill />
          <Link
            to="/login"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1.5),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('lg'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('secondary'),
              cm.textColor('primary'),
              cm.textSize({ px: 13 }),
              cm.fontWeight('semibold'),
              cm.when({ on: 'hover' }).bgColor('secondary', 10),
              cm.transition('colors'),
              cm.duration(150),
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
              <span className="material-symbols-outlined">shield_person</span>
            </span>
            <span>
              {t('resetPassword.operatorPortal', {}, { defaultValue: 'Operator Portal' })}
            </span>
          </Link>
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
          data-mol-id="reset-back-link"
        >
          {t('forgotPassword.backToSignIn', {}, { defaultValue: 'Back to sign in' })}
        </Link>
      }
      aside={
        <>
          {/* Credential security protocol timeline */}
          <div
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 60),
              cm.cornerRadius('xl'),
              cm.sp('p', 6),
              cm.when({ from: 'lg' }).sp('p', 7),
              'sb-card-shadow',
            )}
          >
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('mb', 4),
                cm.sp('pb', 3),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant', undefined, 40),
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
                <span className="material-symbols-outlined">shield</span>
              </span>
              <h2 className={cm.cn('sb-serif', cm.textSize('xl'), cm.textColor('primary'))}>
                {t(
                  'resetPassword.protocolTitle',
                  {},
                  { defaultValue: 'Credential Security Protocol' },
                )}
              </h2>
            </div>
            <p
              className={cm.cn(
                cm.textSize({ px: 13 }),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 6),
              )}
            >
              {t(
                'resetPassword.protocolBody',
                {},
                {
                  defaultValue:
                    'Switchboard guarantees zero-downtime receptionist continuity during operator credential rollouts.',
                },
              )}
            </p>
            <div className={cm.cn(cm.spaceBetween(6, 'vertical'))}>
              {PROTOCOL_STEPS.map((step, i) => (
                <div
                  key={step.key}
                  className={cm.cn(cm.display('flex'), cm.alignItems('start'), cm.gap(4))}
                >
                  <div
                    className={cm.cn(
                      cm.w(7),
                      cm.h(7),
                      cm.cornerRadius('full'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textSize({ px: 11 }),
                      cm.fontWeight('bold'),
                      cm.flexShrink(0),
                      cm.borderWidth(),
                      i === 0
                        ? cm.cn(
                            cm.bgColor('primary'),
                            cm.textColor('on-primary'),
                            cm.borderColor('primary'),
                          )
                        : i === 1
                          ? cm.cn(
                              cm.bgColor('secondary'),
                              cm.textColor('on-secondary'),
                              cm.borderColor('secondary'),
                            )
                          : cm.cn(
                              cm.bgColor('surface-container-high'),
                              cm.textColor('primary'),
                              cm.borderColor('outline-variant', undefined, 60),
                            ),
                    )}
                    aria-hidden="true"
                  >
                    {i + 1}
                  </div>
                  <div className={cm.cn(cm.spaceBetween(1, 'vertical'))}>
                    <h3
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor('primary'),
                      )}
                    >
                      {t(`resetPassword.steps.${step.key}.title`, {}, { defaultValue: step.title })}
                    </h3>
                    <p
                      className={cm.cn(cm.textSize({ px: 13 }), cm.textColor('on-surface-variant'))}
                    >
                      {t(`resetPassword.steps.${step.key}.body`, {}, { defaultValue: step.body })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Hospitality standards */}
          <div
            className={cm.cn(
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 60),
              cm.cornerRadius('xl'),
              cm.sp('p', 6),
            )}
          >
            <h3
              className={cm.cn(
                'sb-serif',
                cm.textSize('xl'),
                cm.textColor('primary'),
                cm.sp('mb', 2),
              )}
            >
              {t('resetPassword.standardsTitle', {}, { defaultValue: 'Hospitality Standards' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize({ px: 13 }),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 5),
              )}
            >
              {t(
                'resetPassword.standardsBody',
                {},
                {
                  defaultValue:
                    'Designed for independently owned boutique assets demanding uncompromising luxury discretion.',
                },
              )}
            </p>
            <div className={cm.cn(cm.display('grid'), cm.gridColumns(1), cm.gap(3.5))}>
              {STANDARDS.map((item) => (
                <div
                  key={item.key}
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('default'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(3),
                  )}
                >
                  <div
                    className={cm.cn(
                      'sb-icon',
                      cm.display('flex'),
                      cm.h(9),
                      cm.w(9),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.cornerRadius('default'),
                      cm.bgColor('secondary-fixed', 30),
                      cm.textColor('secondary'),
                      cm.flexShrink(0),
                    )}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined">{item.icon}</span>
                  </div>
                  <div>
                    <p
                      className={cm.cn(
                        cm.textSize({ px: 13 }),
                        cm.fontWeight('medium'),
                        cm.textColor('primary'),
                      )}
                    >
                      {t(
                        `resetPassword.standards.${item.key}.title`,
                        {},
                        { defaultValue: item.title },
                      )}
                    </p>
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(
                        `resetPassword.standards.${item.key}.body`,
                        {},
                        { defaultValue: item.body },
                      )}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Duty auditor support */}
          <div
            className={cm.cn(
              cm.bgColor('primary'),
              cm.textColor('surface'),
              cm.cornerRadius('xl'),
              cm.sp('p', 6),
              cm.when({ from: 'lg' }).sp('p', 7),
              'sb-card-shadow-lg',
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', -6),
                cm.offset('bottom', -6),
                cm.w(32),
                cm.h(32),
                cm.bgColor('secondary', 10),
                cm.cornerRadius('full'),
                cm.blur('2xl'),
                cm.pointerEvents('none'),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(3),
                cm.sp('mb', 3),
              )}
            >
              <div
                className={cm.cn(
                  'sb-icon',
                  cm.display('flex'),
                  cm.h(8),
                  cm.w(8),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.cornerRadius('full'),
                  cm.bgColor('secondary'),
                  cm.textColor('on-secondary'),
                )}
                aria-hidden="true"
              >
                <span className="material-symbols-outlined">support_agent</span>
              </div>
              <h3
                className={cm.cn(
                  'sb-serif',
                  cm.textSize('xl'),
                  cm.textColor('surface'),
                  cm.fontWeight('medium'),
                )}
              >
                {t('resetPassword.supportTitle', {}, { defaultValue: 'Duty Auditor Support' })}
              </h3>
            </div>
            <p
              className={cm.cn(
                cm.textSize({ px: 13 }),
                cm.textColor('on-primary'),
                cm.sp('mb', 6),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'resetPassword.supportBody',
                {},
                {
                  defaultValue:
                    'Locked out of the front desk workstation mid-shift? Our dedicated night engineer dispatch is on standby 24/7 for supervisor telephone bypass.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.gap(4),
                cm.sp('pt', 2),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('surface', undefined, 20),
              )}
            >
              <div>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.textColor('on-primary'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wide'),
                  )}
                >
                  {t('resetPassword.emergencyLine', {}, { defaultValue: 'Emergency Line' })}
                </p>
                <p
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize('sm'),
                    cm.textColor('surface'),
                    cm.fontWeight('semibold'),
                  )}
                >
                  +33 (0)1 89 40 22 10
                </p>
              </div>
              <Link
                to="/#demo-simulator"
                className={cm.cn(
                  cm.sp('px', 3.5),
                  cm.sp('py', 2),
                  cm.cornerRadius('default'),
                  cm.bgColor('surface'),
                  cm.textColor('primary'),
                  cm.textSize({ px: 13 }),
                  cm.fontWeight('semibold'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  cm.transition('colors'),
                )}
              >
                {t('forgotPassword.contactDispatch', {}, { defaultValue: 'Contact Dispatch' })}
              </Link>
            </div>
          </div>
        </>
      }
    >
      <form
        onSubmit={handleSubmit}
        className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}
        aria-label={t('resetPassword.formLabel', {}, { defaultValue: 'Set new password form' })}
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
            {t('resetPassword.passwordLabel', {}, { defaultValue: 'New Security Password' })}
          </span>
          <div className={cm.cn(cm.position('relative'))}>
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
              minLength={8}
              data-mol-id="reset-password"
              placeholder={t(
                'resetPassword.newPlaceholder',
                {},
                { defaultValue: 'Enter 12+ characters…' },
              )}
              className={cm.cn(fieldClass, cm.sp('px', 3.5), cm.sp('pr', 10), cm.sp('py', 3))}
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
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'resetPassword.passwordHint',
              {},
              {
                defaultValue:
                  'Avoid public shift passphrases; this key encrypts room folio overrides and guest vault tokens.',
              },
            )}
          </span>
        </label>

        {/* Strength checklist */}
        <div
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('lg'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 50),
            cm.spaceBetween(3, 'vertical'),
          )}
          data-mol-id="reset-strength"
        >
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('between'),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wide'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('resetPassword.entropyLabel', {}, { defaultValue: 'Entropy Assessment' })}
            </span>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('mono'),
              )}
            >
              {metCount}/4
            </span>
          </div>
          <div
            className={cm.cn(cm.display('grid'), cm.gridColumns(4), cm.gap(1.5), cm.h(1.5))}
            aria-hidden="true"
          >
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className={cm.cn(
                  cm.cornerRadius('full'),
                  i < metCount ? cm.bgColor('secondary') : cm.bgColor('surface-container-high'),
                )}
              />
            ))}
          </div>
          <ul
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.gap(2),
              cm.sp('pt', 1),
              cm.textSize({ px: 13 }),
            )}
          >
            {criteria.map((c) => (
              <li
                key={c.key}
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  c.met ? cm.textColor('success') : cm.textColor('on-surface-variant'),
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
                    cm.flexShrink(0),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">
                    {c.met ? 'check_circle' : 'radio_button_unchecked'}
                  </span>
                </span>
                <span>{t(`resetPassword.criteria.${c.key}`, {}, { defaultValue: c.label })}</span>
              </li>
            ))}
          </ul>
        </div>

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
            {t('resetPassword.confirmLabel', {}, { defaultValue: 'Confirm New Security Password' })}
          </span>
          <div className={cm.cn(cm.position('relative'))}>
            <input
              id="confirmPassword"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              required
              minLength={8}
              data-mol-id="reset-confirm-password"
              placeholder={t(
                'resetPassword.confirmPlaceholder',
                {},
                { defaultValue: 'Re-enter security password…' },
              )}
              className={cm.cn(fieldClass, cm.sp('px', 3.5), cm.sp('pr', 10), cm.sp('py', 3))}
            />
            {confirm.length > 0 ? (
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('right', 3),
                  cm.offset('top', '1/2'),
                  cm.translateY('-1/2'),
                  'sb-icon',
                  cm.display('flex'),
                  cm.h(4),
                  cm.w(4),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  password === confirm
                    ? cm.textColor('success')
                    : cm.textColor('on-surface-variant'),
                )}
                aria-hidden="true"
              >
                <span className="material-symbols-outlined">
                  {password === confirm ? 'verified' : 'rule'}
                </span>
              </span>
            ) : null}
          </div>
        </label>

        {mismatch ? (
          <p
            data-mol-id="reset-mismatch"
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
            {t('auth.signup.passwordMismatch', {}, { defaultValue: 'Passwords do not match' })}
          </p>
        ) : null}

        {error ? (
          <p
            data-mol-id="reset-error"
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
          disabled={isResetting || token === ''}
          data-mol-id="reset-submit"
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
          )}
        >
          {isResetting
            ? t('resetPassword.resettingEllipsis', {}, { defaultValue: 'Resetting…' })
            : t('resetPassword.resetButton', {}, { defaultValue: 'Reset password' })}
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

        {/* Trust anchor tags */}
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(3),
            cm.gap(3),
            cm.sp('pt', 2),
          )}
        >
          {TRUST_TAGS.map((tag) => (
            <div
              key={tag.key}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2.5),
                cm.cornerRadius('default'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(2),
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
                  cm.flexShrink(0),
                )}
                aria-hidden="true"
              >
                <span className="material-symbols-outlined">{tag.icon}</span>
              </span>
              <span className={cm.cn(cm.textSize({ px: 11 }), cm.textColor('on-surface-variant'))}>
                {t(`resetPassword.trust.${tag.key}`, {}, { defaultValue: tag.label })}
              </span>
            </div>
          ))}
        </div>
      </form>
    </SwitchboardAuthShell>
  )
}
