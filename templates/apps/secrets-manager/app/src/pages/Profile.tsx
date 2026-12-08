import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SecretsManagerLayout } from '../components/SecretsManagerLayout.js'

interface UserMe {
  props: {
    id: string
    email?: string | null
    name?: string | null
    createdAt?: string | null
    oauthData?: Record<string, unknown> | null
    twoFactorEnabled?: boolean | null
  }
  plan?: {
    name?: string
  }
}

interface TwoFactorSetup {
  QRImageUrl?: string
  keyUrl?: string
  secret?: string
}

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [me, setMe] = useState<UserMe | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Real TOTP two-factor enrollment against POST /api/users/:id/verify-two-factor
  // (setup → QR + secret → enter code → enable; disable → enter code). Status is
  // read from GET /api/users/me. Mirrors the shared @molecule AuthSection flow.
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false)
  const [tfModal, setTfModal] = useState<null | 'enable' | 'disable'>(null)
  const [tfSetup, setTfSetup] = useState<TwoFactorSetup | null>(null)
  const [tfToken, setTfToken] = useState('')
  const [tfLoading, setTfLoading] = useState(false)
  const [tfError, setTfError] = useState('')

  const reload = async () => {
    try {
      const res = await http.get<UserMe>('/api/users/me')
      const data = (res.data as UserMe) ?? null
      setMe(data)
      setName(data?.props?.name ?? '')
      setEmail(data?.props?.email ?? '')
      setTwoFactorEnabled(Boolean(data?.props?.twoFactorEnabled))
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'load failed')
    }
  }

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        await reload()
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!me) return
    setSaving(true)
    try {
      const patch: { name: string; email?: string } = { name: name.trim() }
      const trimmedEmail = email.trim()
      if (trimmedEmail) patch.email = trimmedEmail
      await http.patch(`/api/users/${me.props.id}`, patch)
      setSavedAt(Date.now())
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'save failed')
    } finally {
      setSaving(false)
    }
  }

  const closeTf = useCallback(() => {
    setTfModal(null)
    setTfSetup(null)
    setTfToken('')
    setTfError('')
  }, [])

  useEffect(() => {
    if (tfModal === null) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeTf()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [tfModal, closeTf])

  const startEnable = async () => {
    if (!me) return
    setTfError('')
    setTfToken('')
    setTfSetup(null)
    setTfLoading(true)
    setTfModal('enable')
    try {
      const res = await http.post<TwoFactorSetup>(`/api/users/${me.props.id}/verify-two-factor`, {
        action: 'setup',
      })
      setTfSetup((res.data as TwoFactorSetup | undefined) ?? {})
    } catch (err) {
      setTfError(
        err instanceof Error
          ? err.message
          : t(
              'profile.twoFactor.unavailable',
              {},
              { defaultValue: 'Two-factor authentication is not available for this app.' },
            ),
      )
    } finally {
      setTfLoading(false)
    }
  }

  const openDisable = () => {
    setTfError('')
    setTfToken('')
    setTfSetup(null)
    setTfModal('disable')
  }

  const submitTf = async (action: 'enable' | 'disable') => {
    if (!me) return
    setTfError('')
    setTfLoading(true)
    try {
      await http.post(`/api/users/${me.props.id}/verify-two-factor`, {
        action,
        token: tfToken.trim(),
      })
      setTwoFactorEnabled(action === 'enable')
      closeTf()
    } catch (err) {
      setTfError(
        err instanceof Error
          ? err.message
          : t('profile.twoFactor.invalidCode', {}, { defaultValue: 'Invalid code' }),
      )
    } finally {
      setTfLoading(false)
    }
  }

  return (
    <SecretsManagerLayout>
      <div
        className={cm.cn(
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.gap(5),
          cm.sp('p', 6),
          cm.sp('pb', 12),
          cm.when({ from: 'md' }).sp('p', 8),
        )}
      >
        <header className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(2))}>
          <span
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              'text-muted',
            )}
          >
            {t('profile.kicker', {}, { defaultValue: 'Personal account' })}
          </span>
          <h1
            className={cm.cn(
              cm.fontFamily('headline'),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              'text-text',
            )}
          >
            {t('nav.profile', {}, { defaultValue: 'Profile' })}
          </h1>
          <p className={cm.cn(cm.fontFamily('body'), cm.textSize('sm'), 'text-muted')}>
            {t(
              'profile.subheading',
              {},
              { defaultValue: 'Identity, second-factor devices, and active sessions.' },
            )}
          </p>
        </header>

        {loading ? (
          <div
            data-mol-id="profile-loading"
            className={cm.cn(
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('p', 6),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              'text-muted',
            )}
          >
            {t('nav.loadingProfile', {}, { defaultValue: 'Loading profile…' })}
          </div>
        ) : !me ? (
          <div
            data-mol-id="profile-error"
            className={cm.cn(
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 40),
              cm.bgColor('error', 10),
              cm.sp('p', 4),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textColor('error'),
            )}
          >
            {error ?? t('nav.couldNotLoadProfile', {}, { defaultValue: 'Could not load profile.' })}
          </div>
        ) : (
          <>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gap(5),
                cm.when({ from: 'lg' }).gridTemplate([{ fr: 1.4 }, { fr: 1 }]),
              )}
            >
              <article
                className={cm.cn(
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.bgColor('surface'),
                  cm.sp('p', 5),
                )}
              >
                <header
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    'text-muted',
                  )}
                >
                  {t('nav.identity', {}, { defaultValue: 'Identity' })}
                </header>
                <div
                  className={cm.cn(
                    cm.sp('mt', 4),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(4),
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.h(14),
                      cm.w(14),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.cornerRadius('full'),
                      cm.borderWidth(),
                      cm.borderColor('border'),
                      cm.bgColor('background'),
                      cm.fontFamily('mono'),
                      cm.textSize('2xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                    )}
                  >
                    {(me.props.email ?? me.props.name ?? 'A').charAt(0).toUpperCase()}
                  </span>
                  <div className={cm.cn(cm.flex({ direction: 'col' }))}>
                    <span
                      data-mol-id="profile-email"
                      className={cm.cn(
                        cm.fontFamily('headline'),
                        cm.textSize('lg'),
                        cm.fontWeight('semibold'),
                        'text-text',
                      )}
                    >
                      {me.props.email ?? '—'}
                    </span>
                    <span className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'), 'text-muted')}>
                      {me.props.createdAt
                        ? `${t('profile.joined', {}, { defaultValue: 'joined' })} ${new Date(me.props.createdAt).toLocaleDateString()}`
                        : ''}
                    </span>
                  </div>
                </div>

                <form
                  onSubmit={submit}
                  className={cm.cn(
                    cm.sp('mt', 5),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.gap(3),
                  )}
                >
                  <label
                    className={cm.cn(
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.gap(1),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      'text-muted',
                    )}
                  >
                    {t('form.displayName', {}, { defaultValue: 'Display name' })}
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      data-mol-id="profile-name"
                      className={cm.cn(
                        cm.h(9),
                        cm.cornerRadius('md'),
                        cm.borderWidth(),
                        cm.borderColor('border'),
                        cm.bgColor('background'),
                        cm.sp('px', 3),
                        cm.fontFamily('mono'),
                        cm.textSize('sm'),
                        'text-text',
                        cm.when({ on: 'focus' }).borderColor('primary'),
                        cm.when({ on: 'focus' }).outline('none'),
                        cm.when({ on: 'focus' }).ring(1),
                        cm.when({ on: 'focus' }).ringColor('primary'),
                      )}
                    />
                  </label>
                  <label
                    className={cm.cn(
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.gap(1),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      'text-muted',
                    )}
                  >
                    {t('settings.email', {}, { defaultValue: 'Email' })}
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      data-mol-id="profile-email-input"
                      autoComplete="email"
                      className={cm.cn(
                        cm.h(9),
                        cm.cornerRadius('md'),
                        cm.borderWidth(),
                        cm.borderColor('border'),
                        cm.bgColor('background'),
                        cm.sp('px', 3),
                        cm.fontFamily('mono'),
                        cm.textSize('sm'),
                        'text-text',
                        cm.when({ on: 'focus' }).borderColor('primary'),
                        cm.when({ on: 'focus' }).outline('none'),
                        cm.when({ on: 'focus' }).ring(1),
                        cm.when({ on: 'focus' }).ringColor('primary'),
                      )}
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={saving}
                    data-mol-id="profile-save"
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.h(9),
                      cm.w('fit'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.cornerRadius('default'),
                      cm.bgColor('primary'),
                      cm.sp('px', 3),
                      cm.fontFamily('headline'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-primary'),
                      cm.transition('colors'),
                      cm.when({ on: 'hover' }).bgColor('primary', 90),
                      cm.when({ on: 'disabled' }).cursor('not-allowed'),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                  >
                    {saving
                      ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                      : t('common.save', {}, { defaultValue: 'Save' })}
                  </button>
                  {savedAt ? (
                    <p
                      data-mol-id="profile-saved"
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                        cm.textColor('primary'),
                      )}
                    >
                      {t('common.savedPeriod', {}, { defaultValue: 'Saved.' })}
                    </p>
                  ) : null}
                  {error ? (
                    <p
                      data-mol-id="profile-error"
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                        cm.textColor('error'),
                      )}
                    >
                      {error}
                    </p>
                  ) : null}
                </form>
              </article>

              <article
                className={cm.cn(
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.bgColor('surface'),
                  cm.sp('p', 5),
                )}
              >
                <header
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    'text-muted',
                  )}
                >
                  {t('nav.plan', {}, { defaultValue: 'Plan' })}
                </header>
                <p
                  data-mol-id="profile-plan"
                  className={cm.cn(
                    cm.sp('mt', 3),
                    cm.fontFamily('headline'),
                    cm.textSize('lg'),
                    cm.fontWeight('semibold'),
                    'text-text',
                  )}
                >
                  {me.plan?.name ?? t('nav.free', {}, { defaultValue: 'Free' })}
                </p>
                <p
                  className={cm.cn(
                    cm.sp('mt', 1),
                    cm.fontFamily('body'),
                    cm.textSize('sm'),
                    'text-muted',
                  )}
                >
                  {t(
                    'profile.plan.description',
                    {},
                    { defaultValue: 'Manage your subscription, see limits, and upgrade.' },
                  )}
                </p>
                <Link
                  to="/pricing"
                  data-mol-id="profile-plan-cta"
                  className={cm.cn(
                    cm.sp('mt', 3),
                    cm.display('inline-flex'),
                    cm.h(8),
                    cm.alignItems('center'),
                    cm.gap(1),
                    cm.cornerRadius('default'),
                    cm.borderWidth(),
                    cm.borderColor('primary', undefined, 30),
                    cm.bgColor('primary', 10),
                    cm.sp('px', 3),
                    cm.fontFamily('headline'),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor('primary'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).borderColor('primary'),
                    cm.when({ on: 'hover' }).bgColor('primary'),
                    cm.when({ on: 'hover' }).textColor('on-primary'),
                  )}
                >
                  {t('profile.plan.cta', {}, { defaultValue: 'View plans' })}
                  <span
                    aria-hidden="true"
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                  >
                    arrow_forward
                  </span>
                </Link>
              </article>

              <article
                data-mol-id="profile-2fa"
                className={cm.cn(
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.bgColor('surface'),
                  cm.sp('p', 5),
                )}
              >
                <header
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    'text-muted',
                  )}
                >
                  {t('profile.twoFactor.kicker', {}, { defaultValue: 'Two-factor authentication' })}
                </header>
                <p
                  data-mol-id="profile-2fa-status"
                  className={cm.cn(
                    cm.sp('mt', 3),
                    cm.fontFamily('headline'),
                    cm.textSize('lg'),
                    cm.fontWeight('semibold'),
                    'text-text',
                  )}
                >
                  {twoFactorEnabled
                    ? t('profile.twoFactor.on', {}, { defaultValue: 'Enabled' })
                    : t('profile.twoFactor.off', {}, { defaultValue: 'Not enabled' })}
                </p>
                <p
                  className={cm.cn(
                    cm.sp('mt', 1),
                    cm.fontFamily('body'),
                    cm.textSize('sm'),
                    'text-muted',
                  )}
                >
                  {t(
                    'profile.twoFactor.description',
                    {},
                    {
                      defaultValue:
                        'Protect your account with a time-based one-time code (TOTP) from an authenticator app.',
                    },
                  )}
                </p>
                {twoFactorEnabled ? (
                  <button
                    type="button"
                    onClick={openDisable}
                    data-mol-id="profile-2fa-disable"
                    className={cm.cn(
                      cm.sp('mt', 3),
                      cm.display('inline-flex'),
                      cm.h(8),
                      cm.w('fit'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.cornerRadius('default'),
                      cm.borderWidth(),
                      cm.borderColor('border'),
                      cm.bgColor('surface'),
                      cm.sp('px', 3),
                      cm.fontFamily('headline'),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      'text-muted',
                      cm.transition('colors'),
                      cm.when({ on: 'hover' }).borderColor('error'),
                      cm.when({ on: 'hover' }).textColor('error'),
                    )}
                  >
                    {t('profile.twoFactor.disable', {}, { defaultValue: 'Disable' })}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startEnable}
                    disabled={tfLoading}
                    data-mol-id="profile-2fa-enable"
                    className={cm.cn(
                      cm.sp('mt', 3),
                      cm.display('inline-flex'),
                      cm.h(8),
                      cm.w('fit'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.cornerRadius('default'),
                      cm.bgColor('primary'),
                      cm.sp('px', 3),
                      cm.fontFamily('headline'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-primary'),
                      cm.transition('colors'),
                      cm.when({ on: 'hover' }).bgColor('primary', 90),
                      cm.when({ on: 'disabled' }).cursor('not-allowed'),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                  >
                    {t('profile.twoFactor.enable', {}, { defaultValue: 'Enable' })}
                  </button>
                )}
              </article>
            </div>

            {tfModal !== null ? (
              <div
                role="presentation"
                data-mol-id="profile-2fa-modal"
                className={cm.cn(
                  cm.position('fixed'),
                  cm.inset(0),
                  cm.zIndex(50),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  'bg-bg/70',
                  cm.sp('p', 6),
                  cm.backdropBlur('sm'),
                )}
                onClick={(e) => {
                  if (e.target === e.currentTarget) closeTf()
                }}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="profile-2fa-title"
                  className={cm.cn(
                    cm.display('flex'),
                    cm.w('full'),
                    cm.maxW('md'),
                    cm.flexDirection('col'),
                    cm.gap(4),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('border'),
                    cm.bgColor('surface'),
                    cm.sp('p', 6),
                    cm.shadow('xl'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                    )}
                  >
                    <h2
                      id="profile-2fa-title"
                      className={cm.cn(
                        cm.fontFamily('headline'),
                        cm.textSize('lg'),
                        cm.fontWeight('semibold'),
                        'text-text',
                      )}
                    >
                      {tfModal === 'disable'
                        ? t(
                            'profile.twoFactor.disableTitle',
                            {},
                            { defaultValue: 'Disable two-factor authentication' },
                          )
                        : t(
                            'profile.twoFactor.enableTitle',
                            {},
                            { defaultValue: 'Enable two-factor authentication' },
                          )}
                    </h2>
                    <button
                      type="button"
                      onClick={closeTf}
                      aria-label={t('common.close', {}, { defaultValue: 'Close' })}
                      className={cm.cn('text-muted hover:text-text')}
                    >
                      <span aria-hidden="true" className="material-symbols-outlined">
                        close
                      </span>
                    </button>
                  </div>

                  {tfError ? (
                    <p
                      data-mol-id="profile-2fa-error"
                      className={cm.cn(
                        cm.cornerRadius('default'),
                        cm.borderWidth(),
                        cm.borderColor('error', undefined, 40),
                        cm.bgColor('error', 10),
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.fontFamily('mono'),
                        cm.textSize('xs'),
                        cm.textColor('error'),
                      )}
                    >
                      {tfError}
                    </p>
                  ) : null}

                  {tfModal === 'enable' && tfSetup?.QRImageUrl ? (
                    <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(3))}>
                      <p className={cm.cn(cm.fontFamily('body'), cm.textSize('sm'), 'text-muted')}>
                        {t(
                          'profile.twoFactor.scan',
                          {},
                          {
                            defaultValue:
                              'Scan this QR code with your authenticator app, then enter the 6-digit code.',
                          },
                        )}
                      </p>
                      <img
                        src={tfSetup.QRImageUrl}
                        alt={t(
                          'profile.twoFactor.qrAlt',
                          {},
                          { defaultValue: 'Two-factor QR code' },
                        )}
                        className={cm.cn(
                          cm.sp('mx', 'auto'),
                          cm.h(44),
                          cm.w(44),
                          cm.cornerRadius('md'),
                          cm.borderWidth(),
                          cm.borderColor('border'),
                          cm.bgColor('background'),
                          cm.sp('p', 2),
                        )}
                      />
                      {tfSetup.secret ? (
                        <p
                          className={cm.cn(
                            cm.wordBreak('all'),
                            cm.textAlign('center'),
                            cm.fontFamily('mono'),
                            cm.textSize({ px: 11 }),
                            'text-muted',
                          )}
                        >
                          {tfSetup.secret}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  {tfModal === 'enable' && !tfSetup && !tfError ? (
                    <p className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'), 'text-muted')}>
                      {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
                    </p>
                  ) : null}

                  {tfModal === 'disable' || tfSetup ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        void submitTf(tfModal === 'disable' ? 'disable' : 'enable')
                      }}
                      className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(3))}
                    >
                      <label
                        className={cm.cn(
                          cm.display('flex'),
                          cm.flexDirection('col'),
                          cm.gap(1),
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          'text-muted',
                        )}
                      >
                        {t('profile.twoFactor.code', {}, { defaultValue: 'Authentication code' })}
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          value={tfToken}
                          onChange={(e) => setTfToken(e.target.value)}
                          data-mol-id="profile-2fa-code"
                          required
                          className={cm.cn(
                            cm.h(9),
                            cm.cornerRadius('md'),
                            cm.borderWidth(),
                            cm.borderColor('border'),
                            cm.bgColor('background'),
                            cm.sp('px', 3),
                            cm.fontFamily('mono'),
                            cm.textSize('sm'),
                            'text-text',
                            cm.when({ on: 'focus' }).borderColor('primary'),
                            cm.when({ on: 'focus' }).outline('none'),
                            cm.when({ on: 'focus' }).ring(1),
                            cm.when({ on: 'focus' }).ringColor('primary'),
                          )}
                        />
                      </label>
                      <button
                        type="submit"
                        disabled={tfLoading}
                        data-mol-id="profile-2fa-submit"
                        className={cm.cn(
                          tfModal === 'disable'
                            ? cm.cn(
                                cm.display('inline-flex'),
                                cm.h(9),
                                cm.w('full'),
                                cm.alignItems('center'),
                                cm.justifyContent('center'),
                                cm.gap(1),
                                cm.cornerRadius('default'),
                                cm.borderWidth(),
                                cm.borderColor('error', undefined, 50),
                                cm.bgColor('error', 10),
                                cm.sp('px', 3),
                                cm.fontFamily('headline'),
                                cm.textSize('xs'),
                                cm.fontWeight('bold'),
                                cm.textColor('error'),
                                cm.transition('colors'),
                                cm.when({ on: 'hover' }).bgColor('error', 20),
                                cm.when({ on: 'disabled' }).cursor('not-allowed'),
                                cm.when({ on: 'disabled' }).opacity(50),
                              )
                            : cm.cn(
                                cm.display('inline-flex'),
                                cm.h(9),
                                cm.w('full'),
                                cm.alignItems('center'),
                                cm.justifyContent('center'),
                                cm.gap(1),
                                cm.cornerRadius('default'),
                                cm.bgColor('primary'),
                                cm.sp('px', 3),
                                cm.fontFamily('headline'),
                                cm.textSize('xs'),
                                cm.fontWeight('bold'),
                                cm.textColor('on-primary'),
                                cm.transition('colors'),
                                cm.when({ on: 'hover' }).bgColor('primary', 90),
                                cm.when({ on: 'disabled' }).cursor('not-allowed'),
                                cm.when({ on: 'disabled' }).opacity(50),
                              ),
                        )}
                      >
                        {tfLoading
                          ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                          : tfModal === 'disable'
                            ? t('profile.twoFactor.disable', {}, { defaultValue: 'Disable' })
                            : t(
                                'profile.twoFactor.verify',
                                {},
                                { defaultValue: 'Verify & enable' },
                              )}
                      </button>
                    </form>
                  ) : null}
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </SecretsManagerLayout>
  )
}

export default Profile
