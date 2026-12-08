import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { useTwoFactorStatus } from '../lib/api.js'

interface Device {
  id: string
  name?: string
  user_agent?: string
  last_active?: string | null
  current?: boolean
}

interface EnrollResponse {
  id: string
  method: string
  secret: string
  otpauthUri: string
}

const SECTIONS: { id: string; icon: string; labelKey: string; defaultLabel: string }[] = [
  {
    id: 'master',
    icon: 'key',
    labelKey: 'settings.section.master',
    defaultLabel: 'Master password',
  },
  {
    id: 'twofa',
    icon: 'shield',
    labelKey: 'settings.section.twofa',
    defaultLabel: 'Two-factor auth',
  },
  {
    id: 'sessions',
    icon: 'devices',
    labelKey: 'settings.section.sessions',
    defaultLabel: 'Sessions & devices',
  },
  { id: 'sync', icon: 'sync', labelKey: 'settings.section.sync', defaultLabel: 'Sync & backup' },
  {
    id: 'language',
    icon: 'language',
    labelKey: 'settings.section.language',
    defaultLabel: 'Language',
  },
  {
    id: 'appearance',
    icon: 'contrast',
    labelKey: 'nav.appearance',
    defaultLabel: 'Appearance',
  },
]

function unwrapList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[]
  if (
    res &&
    typeof res === 'object' &&
    'data' in res &&
    Array.isArray((res as { data: unknown }).data)
  ) {
    return (res as { data: T[] }).data
  }
  return []
}

function unwrapOne<T>(res: unknown): T | null {
  if (res && typeof res === 'object' && 'data' in res) {
    return (res as { data: T }).data
  }
  return res as T
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [active, setActive] = useState('master')
  const [devices, setDevices] = useState<Device[]>([])
  const [devicesLoading, setDevicesLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)
  const [twoFactorEnrollment, setTwoFactorEnrollment] = useState<EnrollResponse | null>(null)
  const [verifyCode, setVerifyCode] = useState('')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const twoFa = useTwoFactorStatus(refreshKey)

  useEffect(() => {
    let cancelled = false
    setDevicesLoading(true)
    http
      .get<unknown>('/api/devices')
      .then((res) => {
        if (!cancelled) setDevices(unwrapList<Device>(res))
      })
      .catch(() => {
        if (!cancelled) setDevices([])
      })
      .finally(() => {
        if (!cancelled) setDevicesLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, refreshKey])

  const startEnroll = async () => {
    setWorking(true)
    setError(null)
    setSuccess(null)
    try {
      const res = await http.post<unknown>('/api/two-factor/enroll', { method: 'totp' })
      const data = unwrapOne<EnrollResponse>(res)
      setTwoFactorEnrollment(data)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start enrollment')
    } finally {
      setWorking(false)
    }
  }

  const verify = async (e: React.FormEvent) => {
    e.preventDefault()
    if (verifyCode.length < 4) return
    setWorking(true)
    setError(null)
    try {
      await http.post('/api/two-factor/verify', { code: verifyCode })
      setSuccess(t('settings.twofa.verified', {}, { defaultValue: '2FA verified.' }))
      setVerifyCode('')
      setTwoFactorEnrollment(null)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed')
    } finally {
      setWorking(false)
    }
  }

  const disable = async () => {
    if (
      !confirm(
        t('settings.twofa.confirmDisable', {}, { defaultValue: 'Disable 2FA on this account?' }),
      )
    )
      return
    setWorking(true)
    setError(null)
    try {
      await http.delete('/api/two-factor')
      setSuccess(t('settings.twofa.disabled', {}, { defaultValue: '2FA disabled.' }))
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disable')
    } finally {
      setWorking(false)
    }
  }

  const revoke = async (id: string) => {
    if (!confirm(t('settings.sessions.confirmRevoke', {}, { defaultValue: 'Revoke this device?' })))
      return
    setWorking(true)
    try {
      await http.delete(`/api/devices/${id}`)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke')
    } finally {
      setWorking(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('p', 4),
        cm.when({ from: 'md' }).sp('p', 8),
        cm.flex({ direction: 'col', gap: 'xl' }),
        cm.maxW('5xl'),
        cm.sp('mx', 'auto'),
      )}
    >
      <header className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary-dark'),
          )}
        >
          {t('settings.account', {}, { defaultValue: 'Account' })}
        </span>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
      </header>

      {error && (
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('error'))} data-testid="settings-error">
          {error}
        </p>
      )}
      {success && (
        <p
          className={cm.cn(cm.textSize('xs'), cm.textColor('success'))}
          data-testid="settings-success"
        >
          {success}
        </p>
      )}

      <div
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
        )}
      >
        <nav
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'xs' }),
            cm.sp('p', 3),
            cm.when({ from: 'lg' }).columnSpan(3),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('primary-light', undefined, 30),
            cm.alignSelf('start'),
          )}
          aria-label={t('nav.settingsSections', {}, { defaultValue: 'Settings sections' })}
        >
          {SECTIONS.map((s) => {
            const isActive = active === s.id
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setActive(s.id)}
                data-testid={`settings-nav-${s.id}`}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.textAlign('left'),
                  cm.transition('colors'),
                  isActive
                    ? cm.cn(cm.bgColor('primary-light'), cm.textColor('primary'))
                    : cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                        cm.when({ on: 'hover' }).textColor('on-surface'),
                      ),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                  aria-hidden="true"
                >
                  {s.icon}
                </span>
                {t(s.labelKey, {}, { defaultValue: s.defaultLabel })}
              </button>
            )
          })}
        </nav>

        <section
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'lg' }),
            cm.when({ from: 'lg' }).columnSpan(9),
          )}
        >
          {active === 'master' && (
            <article
              data-testid="settings-master"
              className={cm.cn(
                cm.sp('p', 6),
                cm.flex({ direction: 'col', gap: 'md' }),
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('primary-light', undefined, 30),
                cm.shadow('sm'),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('settings.master.heading', {}, { defaultValue: 'Master password' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('xl'),
                )}
              >
                {t(
                  'settings.master.body',
                  {},
                  {
                    defaultValue:
                      'Change your master password from the profile menu — your encryption key is derived locally and is never sent to the server.',
                  },
                )}
              </p>
            </article>
          )}

          {active === 'twofa' && (
            <article
              data-testid="settings-twofa"
              className={cm.cn(
                cm.sp('p', 6),
                cm.flex({ direction: 'col', gap: 'md' }),
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('primary-light', undefined, 30),
                cm.shadow('sm'),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('settings.twofa.heading', {}, { defaultValue: 'Two-factor auth' })}
              </h2>
              {twoFa.loading ? (
                <p
                  className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
                  data-testid="twofa-loading"
                >
                  {t('settings.twofa.loading', {}, { defaultValue: 'Loading status…' })}
                </p>
              ) : twoFactorEnrollment ? (
                <form
                  className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}
                  onSubmit={verify}
                  data-testid="twofa-verify-form"
                >
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>
                    {t(
                      'settings.twofa.scanInstruction',
                      {},
                      {
                        defaultValue:
                          'Scan or copy this secret into your authenticator, then enter the 6-digit code.',
                      },
                    )}
                  </p>
                  <p
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface'),
                      cm.bgColor('surface-container-low'),
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.cornerRadius('lg'),
                      cm.wordBreak('all'),
                    )}
                    data-testid="twofa-secret"
                  >
                    {twoFactorEnrollment.secret}
                  </p>
                  <input
                    type="text"
                    value={verifyCode}
                    onChange={(e) => setVerifyCode(e.target.value)}
                    placeholder={t(
                      'settings.twofa.codePlaceholder',
                      {},
                      { defaultValue: '123456' },
                    )}
                    minLength={4}
                    maxLength={12}
                    data-testid="twofa-verify-input"
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('primary-light', undefined, 40),
                      cm.bgColor('surface'),
                      cm.textColor('on-surface'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.when({ on: 'focus' }).ring(2),
                      cm.when({ on: 'focus' }).ringColor('primary', 30),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.fontFamily('mono'),
                    )}
                  />
                  <button
                    type="submit"
                    disabled={working || verifyCode.length < 4}
                    data-testid="twofa-verify-submit"
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.fontWeight('semibold'),
                      cm.textSize('sm'),
                      cm.alignSelf('start'),
                      cm.cornerRadius('lg'),
                      cm.sp('py', 2),
                      cm.bgColor('primary'),
                      cm.textColor('white'),
                      cm.when({ on: 'hover' }).bgColor('primary-hover'),
                      cm.transition('colors'),
                      cm.when({ on: 'disabled' }).opacity(60),
                    )}
                  >
                    {t('settings.twofa.verify', {}, { defaultValue: 'Verify code' })}
                  </button>
                </form>
              ) : twoFa.status?.enrolled && twoFa.status?.verified_at ? (
                <div
                  className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}
                  data-testid="twofa-enrolled"
                >
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('success'))}>
                    {t(
                      'settings.twofa.enrolledMessage',
                      { method: twoFa.status.method ?? 'TOTP' },
                      { defaultValue: '✓ Enrolled via {{method}}' },
                    )}
                  </p>
                  {twoFa.status.verified_at && (
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(
                        'settings.twofa.verifiedAt',
                        { date: new Date(twoFa.status.verified_at).toLocaleString() },
                        { defaultValue: 'Verified {{date}}' },
                      )}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={disable}
                    disabled={working}
                    data-testid="twofa-disable"
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.fontWeight('semibold'),
                      cm.textSize('sm'),
                      cm.alignSelf('start'),
                      cm.cornerRadius('lg'),
                      cm.sp('py', 2),
                      cm.bgColor('surface'),
                      cm.borderWidth(),
                      cm.borderColor('error', undefined, 30),
                      cm.textColor('error'),
                      cm.when({ on: 'hover' }).bgColor('error-light'),
                      cm.transition('colors'),
                      cm.when({ on: 'disabled' }).opacity(60),
                    )}
                  >
                    {t('settings.twofa.disable', {}, { defaultValue: 'Disable 2FA' })}
                  </button>
                </div>
              ) : (
                <div
                  className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}
                  data-testid="twofa-not-enrolled"
                >
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'settings.twofa.notEnrolled',
                      {},
                      {
                        defaultValue:
                          'Not enrolled. Add an authenticator app to protect your vault sign-in.',
                      },
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={startEnroll}
                    disabled={working}
                    data-testid="twofa-enroll"
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.fontWeight('semibold'),
                      cm.textSize('sm'),
                      cm.alignSelf('start'),
                      cm.cornerRadius('lg'),
                      cm.sp('py', 2),
                      cm.bgColor('primary'),
                      cm.textColor('white'),
                      cm.when({ on: 'hover' }).bgColor('primary-hover'),
                      cm.transition('colors'),
                      cm.when({ on: 'disabled' }).opacity(60),
                    )}
                  >
                    {t('settings.twofa.enroll', {}, { defaultValue: 'Enroll TOTP' })}
                  </button>
                </div>
              )}
            </article>
          )}

          {active === 'sessions' && (
            <article
              data-testid="settings-sessions"
              className={cm.cn(
                cm.sp('p', 6),
                cm.flex({ direction: 'col', gap: 'md' }),
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('primary-light', undefined, 30),
                cm.shadow('sm'),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('nav.activeSessions', {}, { defaultValue: 'Active sessions' })}
              </h2>
              {devicesLoading ? (
                <p
                  className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
                  data-testid="devices-loading"
                >
                  {t('settings.sessions.loading', {}, { defaultValue: 'Loading devices…' })}
                </p>
              ) : devices.length === 0 ? (
                <p
                  className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
                  data-testid="devices-empty"
                >
                  {t('settings.sessions.empty', {}, { defaultValue: 'No active devices on file.' })}
                </p>
              ) : (
                <ul
                  className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}
                  data-testid="devices-list"
                >
                  {devices.map((d) => (
                    <li
                      key={d.id}
                      data-testid={`device-${d.id}`}
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'between' }),
                        cm.sp('p', 4),
                        cm.cornerRadius('xl'),
                        cm.borderWidth(),
                        cm.borderColor('primary-light', undefined, 20),
                        cm.bgColor('surface-container-low', 40),
                      )}
                    >
                      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                        <span
                          className={cm.cn(
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.w(9),
                            cm.h(9),
                            cm.cornerRadius('lg'),
                            cm.bgColor('primary-light'),
                            cm.textColor('primary'),
                          )}
                          aria-hidden="true"
                        >
                          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                            devices
                          </span>
                        </span>
                        <div className={cm.cn(cm.flex({ direction: 'col' }))}>
                          <span
                            className={cm.cn(
                              cm.fontWeight('semibold'),
                              cm.textSize('sm'),
                              cm.textColor('on-surface'),
                            )}
                          >
                            {d.name ?? d.user_agent ?? d.id.slice(0, 8)}
                          </span>
                          <span
                            className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                          >
                            {d.last_active
                              ? new Date(d.last_active).toLocaleString()
                              : t('settings.sessions.never', {}, { defaultValue: 'Never used' })}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => revoke(d.id)}
                        disabled={working}
                        data-testid={`device-revoke-${d.id}`}
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.fontWeight('semibold'),
                          cm.textSize('xs'),
                          cm.cornerRadius('md'),
                          cm.sp('py', 1.5),
                          cm.bgColor('surface'),
                          cm.borderWidth(),
                          cm.borderColor('error', undefined, 30),
                          cm.textColor('error'),
                          cm.when({ on: 'hover' }).bgColor('error-light'),
                          cm.transition('colors'),
                          cm.when({ on: 'disabled' }).opacity(60),
                        )}
                      >
                        {t('common.revoke', {}, { defaultValue: 'Revoke' })}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          )}

          {active === 'language' && (
            <article
              data-testid="settings-language"
              className={cm.cn(
                cm.sp('p', 6),
                cm.flex({ direction: 'col', gap: 'md' }),
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('primary-light', undefined, 30),
                cm.shadow('sm'),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('footer.language', {}, { defaultValue: 'Language' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('xl'),
                )}
              >
                {t(
                  'common.chooseTheLanguage',
                  {},
                  { defaultValue: 'Choose the language used throughout the app.' },
                )}
              </p>
              <LanguagePicker />
            </article>
          )}

          {active === 'sync' && (
            <article
              data-testid="settings-sync"
              className={cm.cn(
                cm.sp('p', 6),
                cm.flex({ direction: 'col', gap: 'md' }),
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('primary-light', undefined, 30),
                cm.shadow('sm'),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('settings.sync.heading', {}, { defaultValue: 'Sync & backup' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('xl'),
                )}
              >
                {t(
                  'settings.sync.body',
                  {},
                  {
                    defaultValue:
                      'Vault data syncs automatically across signed-in devices. Encrypted exports remain locked to your master password.',
                  },
                )}
              </p>
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
                <button
                  type="button"
                  data-testid="sync-now"
                  onClick={() => setRefreshKey((k) => k + 1)}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 4),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('lg'),
                    cm.sp('py', 2),
                    cm.bgColor('primary'),
                    cm.textColor('white'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.transition('colors'),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                    aria-hidden="true"
                  >
                    cloud_sync
                  </span>
                  {t('settings.sync.now', {}, { defaultValue: 'Refresh devices' })}
                </button>
              </div>
            </article>
          )}
          {active === 'appearance' && (
            <article
              data-testid="settings-appearance"
              className={cm.cn(
                cm.sp('p', 6),
                cm.flex({ direction: 'col', gap: 'md' }),
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('primary-light', undefined, 30),
                cm.shadow('sm'),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('nav.appearance', {}, { defaultValue: 'Appearance' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('xl'),
                )}
              >
                {t(
                  'common.toggleLightDark',
                  {},
                  { defaultValue: 'Toggle between light and dark mode.' },
                )}
              </p>
              <ThemeToggle />
            </article>
          )}
        </section>
      </div>
    </div>
  )
}

export default Settings
