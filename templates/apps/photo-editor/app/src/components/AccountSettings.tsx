/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
/**
 * Lustra account-management cards for the Settings page.
 *
 * The shared `@molecule/app-settings-panel-react` sections are not a
 * dependency of this app, so these flows are wired directly against the
 * standard auth client + API endpoints, mirroring AccountSection /
 * AuthSection / LogOutDeleteSection behaviour but styled to match the
 * Lustra dark-workspace surface cards used across Settings.
 *
 *  - Account (C6):  edit email          → PATCH /users/:id { email }
 *  - Security (C4): change password      → useChangePassword()
 *  - Devices (C7):  registered devices   → GET /devices
 *  - Danger (C10):  delete account       → DELETE /users/:id { password }
 *
 * Sign out (C9) already lives in PhotoEditorLayout's sidebar, so it is
 * intentionally not duplicated here.
 */
import type { ReactNode } from 'react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

import type { UserProfile } from '@molecule/app-auth'
import {
  useAuth,
  useAuthClient,
  useChangePassword,
  useForm,
  useHttpClient,
  useTranslation,
} from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

interface Device {
  id: string
  name?: string
  platform?: string
  lastSeen?: string
  /** `true` for the device making the current request (the API marks it). */
  isCurrent?: boolean
}

const CARD = () =>
  getClassMap().cn(
    getClassMap().cornerRadius('2xl'),
    getClassMap().bgColor({ var: '--photo-surface' }),
    getClassMap().borderWidth(),
    getClassMap().borderColor({ var: '--photo-border' }),
    getClassMap().sp('p', 6),
  )
const EYEBROW = () =>
  getClassMap().cn(
    getClassMap().textSize({ px: 10 }),
    getClassMap().fontFamily('mono'),
    getClassMap().fontWeight('bold'),
    getClassMap().textTransform('uppercase'),
    getClassMap().letterSpacing('widest'),
    getClassMap().textColor({ var: '--photo-panel-text-accent' }),
  )
const TITLE = () =>
  getClassMap().cn(
    getClassMap().textSize('xl'),
    getClassMap().fontWeight('bold'),
    getClassMap().letterSpacing('tight'),
    getClassMap().textColor({ var: '--photo-text' }),
    getClassMap().sp('mt', 1),
  )
const BODY = () =>
  getClassMap().cn(
    getClassMap().textSize('sm'),
    getClassMap().textColor({ var: '--photo-text-muted' }),
    getClassMap().sp('mt', 1),
    getClassMap().maxW('md'),
  )
const LABEL = () =>
  getClassMap().cn(
    getClassMap().display('block'),
    getClassMap().textSize({ px: 11 }),
    getClassMap().fontFamily('mono'),
    getClassMap().textTransform('uppercase'),
    getClassMap().letterSpacing('widest'),
    getClassMap().textColor({ var: '--photo-text-muted' }),
    getClassMap().sp('mb', 1.5),
  )
const FIELD = () =>
  getClassMap().cn(
    getClassMap().w('full'),
    getClassMap().cornerRadius('lg'),
    getClassMap().bgColor({ var: '--photo-surface-elevated' }),
    getClassMap().borderWidth(),
    getClassMap().borderColor({ var: '--photo-border' }),
    getClassMap().sp('px', 3),
    getClassMap().sp('py', 2),
    getClassMap().textSize('sm'),
    getClassMap().textColor({ var: '--photo-text' }),
    getClassMap().outline('none'),
    getClassMap().when({ on: 'focus' }).borderColor({ var: '--photo-accent' }),
    getClassMap().transition('colors'),
  )
const BTN_PRIMARY = () =>
  getClassMap().cn(
    getClassMap().display('inline-flex'),
    getClassMap().alignItems('center'),
    getClassMap().gap(2),
    getClassMap().sp('px', 4),
    getClassMap().sp('py', 2),
    getClassMap().cornerRadius('lg'),
    getClassMap().textSize('sm'),
    getClassMap().fontWeight('bold'),
    getClassMap().textColor('white'),
    getClassMap().gradientDirection('r'),
    getClassMap().gradientFrom({ var: '--photo-accent' }),
    getClassMap().gradientTo({ var: '--photo-danger' }),
    getClassMap().when({ on: 'hover' }).opacity(90),
    getClassMap().transition('opacity'),
    getClassMap().when({ on: 'disabled' }).opacity(50),
    getClassMap().when({ on: 'disabled' }).cursor('not-allowed'),
  )
const BTN_OUTLINE = () =>
  getClassMap().cn(
    getClassMap().display('inline-flex'),
    getClassMap().alignItems('center'),
    getClassMap().gap(2),
    getClassMap().sp('px', 4),
    getClassMap().sp('py', 2),
    getClassMap().cornerRadius('lg'),
    getClassMap().textSize('sm'),
    getClassMap().fontWeight('medium'),
    getClassMap().textColor({ var: '--photo-text' }),
    getClassMap().borderWidth(),
    getClassMap().borderColor({ var: '--photo-border' }),
    getClassMap().when({ on: 'hover' }).bgColor({ var: '--photo-surface-elevated' }),
    getClassMap().transition('colors'),
    getClassMap().when({ on: 'disabled' }).opacity(50),
  )
const BTN_DANGER = () =>
  getClassMap().cn(
    getClassMap().display('inline-flex'),
    getClassMap().alignItems('center'),
    getClassMap().gap(2),
    getClassMap().sp('px', 4),
    getClassMap().sp('py', 2),
    getClassMap().cornerRadius('lg'),
    getClassMap().textSize('sm'),
    getClassMap().fontWeight('bold'),
    getClassMap().textColor('white'),
    getClassMap().bgColor({ var: '--photo-danger' }),
    getClassMap().when({ on: 'hover' }).opacity(90),
    getClassMap().transition('opacity'),
    getClassMap().when({ on: 'disabled' }).opacity(50),
    getClassMap().when({ on: 'disabled' }).cursor('not-allowed'),
  )

function LustraModal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  const cm = getClassMap()
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    globalThis.addEventListener('keydown', onKey)
    return () => globalThis.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div
      className={cm.cn(
        cm.position('fixed'),
        cm.inset(0),
        cm.zIndex(50),
        cm.display('flex'),
        cm.alignItems('center'),
        cm.justifyContent('center'),
        cm.sp('p', 4),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.bgColor('black', 60),
          cm.backdropBlur('sm'),
        )}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.w('full'),
          cm.maxW('md'),
          cm.cornerRadius('2xl'),
          cm.bgColor({ var: '--photo-surface' }),
          cm.borderWidth(),
          cm.borderColor({ var: '--photo-border' }),
          cm.sp('p', 6),
          cm.shadow('2xl'),
        )}
      >
        <h3
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor({ var: '--photo-text' }),
            cm.sp('mb', 4),
          )}
        >
          {title}
        </h3>
        {children}
      </div>
    </div>
  )
}

export function AccountSettings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user, logout } = useAuth<UserProfile>()
  const authClient = useAuthClient<UserProfile>()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { status: pwStatus, error: pwError, changePassword, reset: resetPw } = useChangePassword()

  // C6 — email -------------------------------------------------------------
  const [email, setEmail, fillEmail] = useForm({
    defaultValues: { email: user?.email ?? '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('email')
  const [emailTouched, setEmailTouched] = useState(false)
  const [emailState, setEmailState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [emailError, setEmailError] = useState('')

  useEffect(() => {
    // Adopt the profile email once it loads, unless the user already typed.
    if (!emailTouched && user?.email) fillEmail(user.email)
  }, [user?.email, emailTouched, fillEmail])

  // C6 — display name ------------------------------------------------------
  const [name, setName, fillName] = useForm({
    defaultValues: { name: user?.name ?? '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('name')
  const [nameTouched, setNameTouched] = useState(false)
  const [nameState, setNameState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [nameError, setNameError] = useState('')

  useEffect(() => {
    // Adopt the profile name once it loads, unless the user already typed.
    if (!nameTouched && user?.name) fillName(user.name)
  }, [user?.name, nameTouched, fillName])

  const handleSaveName = async (): Promise<void> => {
    const current = authClient.getState().user
    if (name === (current?.name ?? '')) return
    setNameState('saving')
    setNameError('')
    try {
      await http.patch(`/users/${current?.id}`, { name })
      if (current) authClient.setUser({ ...current, name })
      setNameState('saved')
      setNameTouched(false)
    } catch (err) {
      setNameError(
        err instanceof Error
          ? err.message
          : t('settings.account.nameError', {}, { defaultValue: 'Could not update your name.' }),
      )
      setNameState('idle')
    }
  }

  const handleSaveEmail = async (): Promise<void> => {
    const current = authClient.getState().user
    if (!email || email === current?.email) return
    setEmailState('saving')
    setEmailError('')
    try {
      await http.patch(`/users/${current?.id}`, { email })
      if (current) authClient.setUser({ ...current, email })
      setEmailState('saved')
      setEmailTouched(false)
    } catch (err) {
      setEmailError(
        err instanceof Error
          ? err.message
          : t('settings.account.emailError', {}, { defaultValue: 'Could not update your email.' }),
      )
      setEmailState('idle')
    }
  }

  // C4 — change password ---------------------------------------------------
  const [showPwModal, setShowPwModal] = useState(false)
  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [pwSuccess, setPwSuccess] = useState(false)

  const handleChangePassword = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    try {
      await changePassword(currentPw, newPw)
      setShowPwModal(false)
      setCurrentPw('')
      setNewPw('')
      setPwSuccess(true)
      resetPw()
    } catch (_error) {
      // Error surfaced via the useChangePassword hook's `error`; the modal
      // stays open so the user can retry.
    }
  }

  // C7 — devices -----------------------------------------------------------
  const [devices, setDevices] = useState<Device[]>([])
  const [devicesLoading, setDevicesLoading] = useState(true)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [revokingId, setRevokingId] = useState<string | null>(null)

  const loadDevices = useCallback(async (): Promise<void> => {
    try {
      const resp = await http.get<{ data?: Device[] } | Device[]>('/devices')
      const body = resp.data
      const list = Array.isArray(body) ? body : (body?.data ?? [])
      setDevices(list)
    } catch (_error) {
      // Devices endpoint is optional; the section renders empty when unavailable.
    } finally {
      setDevicesLoading(false)
    }
  }, [http])

  useEffect(() => {
    void loadDevices()
  }, [loadDevices])

  // Revoking deletes the device row (DELETE /devices/:id). The API's
  // authorization layer enforces server-side revocation, so the removed
  // device is actually signed out — not just hidden from the list.
  const revokeDevice = async (id: string): Promise<void> => {
    setRevokingId(id)
    try {
      await http.delete(`/devices/${id}`)
      setConfirmingId(null)
      await loadDevices()
    } catch (_error) {
      // Best-effort — keep the row so the user can retry the revoke.
    } finally {
      setRevokingId(null)
    }
  }

  // C10 — delete account ---------------------------------------------------
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deletePw, setDeletePw] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const handleDelete = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    const current = authClient.getState().user
    setDeleting(true)
    setDeleteError('')
    try {
      await http.delete(`/users/${current?.id}`, { data: { password: deletePw } })
      await logout()
      navigate('/login', { replace: true })
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : t(
              'settings.account.deleteError',
              {},
              { defaultValue: 'Could not delete your account. Check your password and try again.' },
            ),
      )
      setDeleting(false)
    }
  }

  const emailDirty = email !== (user?.email ?? '') && email.length > 0

  return (
    <div
      className={cm.cn(
        cm.display('grid'),
        cm.gridColumns(1),
        cm.when({ from: 'lg' }).gridColumns(2),
        cm.gap(6),
        cm.sp('mb', 6),
      )}
      data-mol-id="settings-account"
    >
      {/* C6 — Account / email */}
      <section className={cm.cn(CARD())}>
        <p className={cm.cn(EYEBROW())}>
          {t('settings.account.eyebrow', {}, { defaultValue: '// account' })}
        </p>
        <h3 className={cm.cn(TITLE())}>
          {t('settings.account.title', {}, { defaultValue: 'Account' })}
        </h3>
        <p className={cm.cn(BODY())}>
          {t(
            'settings.account.body',
            { appName: APP_NAME },
            { defaultValue: 'The email tied to your {{appName}} workspace and sign-in.' },
          )}
        </p>
        <div className={cm.cn(cm.sp('mt', 5))}>
          <label htmlFor="account-name" className={cm.cn(LABEL())}>
            {t('settings.account.name', {}, { defaultValue: 'Display name' })}
          </label>
          <input
            id="account-name"
            type="text"
            value={name}
            onChange={(e) => {
              setNameTouched(true)
              setName(e.target.value)
              setNameState('idle')
            }}
            onBlur={handleSaveName}
            className={cm.cn(FIELD())}
            autoComplete="name"
            data-mol-id="account-name-input"
          />
          {nameError && (
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 2),
                cm.textColor({ var: '--mol-color-error' }),
              )}
              data-mol-id="account-name-error"
            >
              {nameError}
            </p>
          )}
          {nameState === 'saving' && (
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 2),
                cm.textColor({ var: '--photo-text-muted' }),
              )}
              data-mol-id="account-name-saving"
            >
              {t('settings.account.nameSaving', {}, { defaultValue: 'Saving…' })}
            </p>
          )}
          {nameState === 'saved' && (
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 2),
                cm.textColor({ var: '--mol-color-success' }),
              )}
              data-mol-id="account-name-saved"
            >
              {t('settings.account.nameSaved', {}, { defaultValue: 'Name updated.' })}
            </p>
          )}
        </div>
        <div className={cm.cn(cm.sp('mt', 4))}>
          <label htmlFor="account-email" className={cm.cn(LABEL())}>
            {t('settings.account.email', {}, { defaultValue: 'Email address' })}
          </label>
          <input
            id="account-email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmailTouched(true)
              setEmail(e.target.value)
              setEmailState('idle')
            }}
            className={cm.cn(FIELD())}
            autoComplete="email"
            data-mol-id="account-email-input"
          />
          {emailError && (
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 2),
                cm.textColor({ var: '--mol-color-error' }),
              )}
              data-mol-id="account-email-error"
            >
              {emailError}
            </p>
          )}
          {emailState === 'saved' && !emailDirty && (
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 2),
                cm.textColor({ var: '--mol-color-success' }),
              )}
              data-mol-id="account-email-saved"
            >
              {t('settings.account.emailSaved', {}, { defaultValue: 'Email updated.' })}
            </p>
          )}
          <div className={cm.cn(cm.sp('mt', 4))}>
            <button
              type="button"
              onClick={handleSaveEmail}
              disabled={!emailDirty || emailState === 'saving'}
              className={cm.cn(BTN_PRIMARY())}
              data-mol-id="account-email-save"
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
                save
              </span>
              {emailState === 'saving'
                ? t('settings.account.emailSaving', {}, { defaultValue: 'Saving…' })
                : t('settings.account.emailSave', {}, { defaultValue: 'Save email' })}
            </button>
          </div>
        </div>
      </section>

      {/* C4 — Security / password */}
      <section className={cm.cn(CARD())}>
        <p className={cm.cn(EYEBROW())}>
          {t('settings.security.eyebrow', {}, { defaultValue: '// security' })}
        </p>
        <h3 className={cm.cn(TITLE())}>
          {t('settings.security.title', {}, { defaultValue: 'Password' })}
        </h3>
        <p className={cm.cn(BODY())}>
          {t(
            'settings.security.body',
            { appName: APP_NAME },
            { defaultValue: 'Update the password you use to sign in to {{appName}}.' },
          )}
        </p>
        <div className={cm.cn(cm.sp('mt', 5))}>
          <button
            type="button"
            onClick={() => {
              setPwSuccess(false)
              resetPw()
              setShowPwModal(true)
            }}
            className={cm.cn(BTN_OUTLINE())}
            data-mol-id="account-change-password"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
              lock
            </span>
            {t('settings.changePassword', {}, { defaultValue: 'Change password' })}
          </button>
          {pwSuccess && (
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 3),
                cm.textColor({ var: '--mol-color-success' }),
              )}
              data-mol-id="account-password-saved"
            >
              {t('settings.account.passwordSaved', {}, { defaultValue: 'Password changed.' })}
            </p>
          )}
        </div>
      </section>

      {/* C7 — Devices */}
      <section className={cm.cn(CARD())}>
        <p className={cm.cn(EYEBROW())}>
          {t('settings.devices.eyebrow', {}, { defaultValue: '// devices' })}
        </p>
        <h3 className={cm.cn(TITLE())}>
          {t('settings.devices.title', {}, { defaultValue: 'Devices' })}
        </h3>
        <p className={cm.cn(BODY())}>
          {t(
            'settings.devices.body',
            {},
            { defaultValue: 'Sessions currently signed in to your account.' },
          )}
        </p>
        {devicesLoading ? (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.italic,
              cm.textColor({ var: '--photo-text-muted' }),
              cm.sp('mt', 4),
            )}
            data-mol-id="account-devices-loading"
          >
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : devices.length === 0 ? (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.italic,
              cm.textColor({ var: '--photo-text-muted' }),
              cm.sp('mt', 4),
            )}
            data-mol-id="account-devices-empty"
          >
            {t('settings.devices.empty', {}, { defaultValue: 'No other devices on file.' })}
          </p>
        ) : (
          <ul
            className={cm.cn(
              cm.divider('y'),
              cm.dividerColor({ var: '--photo-border' }),
              cm.sp('mt', 3),
            )}
            data-mol-id="account-devices-list"
          >
            {devices.map((device) => (
              <li
                key={device.id}
                className={cm.cn(cm.sp('py', 3))}
                data-mol-id={`account-device-${device.id}`}
              >
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                    cm.gap(3),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(3),
                      cm.minW(0),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 18 }),
                        cm.textColor({ var: '--photo-text-muted' }),
                      )}
                      aria-hidden="true"
                    >
                      devices
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor({ var: '--photo-text' }),
                        cm.textTruncate,
                      )}
                    >
                      {device.name ||
                        device.platform ||
                        t('settings.devices.unknown', {}, { defaultValue: 'Unknown device' })}
                    </span>
                    {device.isCurrent && (
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.fontFamily('mono'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor({ var: '--photo-panel-text-accent' }),
                          cm.flexShrink(0),
                        )}
                      >
                        {t('settings.devices.thisDevice', {}, { defaultValue: 'This device' })}
                      </span>
                    )}
                  </div>
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(3),
                      cm.flexShrink(0),
                    )}
                  >
                    {device.lastSeen && (
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.fontFamily('mono'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor({ var: '--photo-text-muted' }),
                        )}
                      >
                        {device.lastSeen}
                      </span>
                    )}
                    {!device.isCurrent &&
                      (confirmingId === device.id ? (
                        <span
                          className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}
                        >
                          <button
                            type="button"
                            onClick={() => setConfirmingId(null)}
                            disabled={revokingId === device.id}
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.sp('px', 3),
                              cm.sp('py', 1),
                              cm.cornerRadius('md'),
                              cm.borderWidth(),
                              cm.borderColor({ var: '--photo-border' }),
                              cm.textColor({ var: '--photo-text' }),
                              cm.when({ on: 'hover' }).bgColor({ var: '--photo-surface-elevated' }),
                              cm.transition('colors'),
                              cm.when({ on: 'disabled' }).opacity(50),
                            )}
                          >
                            {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                          </button>
                          <button
                            type="button"
                            onClick={() => revokeDevice(device.id)}
                            disabled={revokingId === device.id}
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.fontWeight('bold'),
                              cm.sp('px', 3),
                              cm.sp('py', 1),
                              cm.cornerRadius('md'),
                              cm.bgColor({ var: '--photo-danger' }),
                              cm.textColor('white'),
                              cm.when({ on: 'hover' }).opacity(90),
                              cm.transition('opacity'),
                              cm.when({ on: 'disabled' }).opacity(50),
                              cm.when({ on: 'disabled' }).cursor('not-allowed'),
                            )}
                            data-mol-id={`account-device-revoke-confirm-${device.id}`}
                          >
                            {revokingId === device.id
                              ? t(
                                  'settings.devices.signingOut',
                                  {},
                                  { defaultValue: 'Signing out…' },
                                )
                              : t('settings.devices.signOut', {}, { defaultValue: 'Sign out' })}
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmingId(device.id)}
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontFamily('mono'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.textColor({ var: '--photo-text-muted' }),
                            cm.when({ on: 'hover' }).textColor({ var: '--photo-danger' }),
                            cm.transition('colors'),
                          )}
                          data-mol-id={`account-device-revoke-${device.id}`}
                        >
                          {t('settings.devices.signOut', {}, { defaultValue: 'Sign out' })}
                        </button>
                      ))}
                  </div>
                </div>
                {confirmingId === device.id && (
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor({ var: '--photo-text-muted' }),
                      cm.sp('mt', 2),
                      cm.sp('pl', { px: 30 }),
                    )}
                    data-mol-id={`account-device-revoke-warning-${device.id}`}
                  >
                    {t(
                      'settings.devices.revokeWarning',
                      {},
                      {
                        defaultValue: "This device's access will be revoked shortly. Sign it out?",
                      },
                    )}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* C10 — Danger zone */}
      <section
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor({ var: '--photo-danger' }, undefined, 40),
          cm.bgColor({ var: '--photo-danger' }, 5),
          cm.sp('p', 6),
          cm.when({ from: 'lg' }).columnSpan(2),
        )}
        data-mol-id="settings-danger-zone"
      >
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontFamily('mono'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor({ var: '--photo-danger' }),
          )}
        >
          {t('settings.danger.eyebrow', {}, { defaultValue: '// danger zone' })}
        </p>
        <h3 className={cm.cn(TITLE())}>
          {t('settings.deleteAccount', {}, { defaultValue: 'Delete account' })}
        </h3>
        <p className={cm.cn(BODY())}>
          {t(
            'settings.danger.body',
            {},
            {
              defaultValue:
                'Permanently delete your account, library, and edits. This cannot be undone.',
            },
          )}
        </p>
        <div className={cm.cn(cm.sp('mt', 5))}>
          <button
            type="button"
            onClick={() => {
              setDeleteError('')
              setDeletePw('')
              setShowDeleteModal(true)
            }}
            className={cm.cn(BTN_DANGER())}
            data-mol-id="account-delete-account"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
              delete_forever
            </span>
            {t('settings.deleteAccount', {}, { defaultValue: 'Delete account' })}
          </button>
        </div>
      </section>

      {/* Change-password modal */}
      <LustraModal
        open={showPwModal}
        onClose={() => {
          setShowPwModal(false)
          resetPw()
        }}
        title={t('settings.changePasswordModal.title', {}, { defaultValue: 'Change password' })}
      >
        {pwError && (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mb', 4),
              cm.cornerRadius('lg'),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.bgColor({ var: '--photo-danger' }, 10),
              cm.textColor({ var: '--mol-color-error' }),
              cm.borderWidth(),
              cm.borderColor({ var: '--photo-danger' }, undefined, 30),
            )}
            data-mol-id="account-password-error"
          >
            {pwError.message ||
              t(
                'settings.changePasswordModal.error',
                {},
                { defaultValue: 'Could not change password.' },
              )}
          </p>
        )}
        <form
          onSubmit={handleChangePassword}
          className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(4))}
        >
          <div>
            <label htmlFor="current-pw" className={cm.cn(LABEL())}>
              {t(
                'settings.changePasswordModal.currentPassword',
                {},
                { defaultValue: 'Current password' },
              )}
            </label>
            <input
              id="current-pw"
              type="password"
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              autoComplete="current-password"
              required
              className={cm.cn(FIELD())}
              data-mol-id="account-current-password"
            />
          </div>
          <div>
            <label htmlFor="new-pw" className={cm.cn(LABEL())}>
              {t('settings.changePasswordModal.newPassword', {}, { defaultValue: 'New password' })}
            </label>
            <input
              id="new-pw"
              type="password"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              autoComplete="new-password"
              required
              className={cm.cn(FIELD())}
              data-mol-id="account-new-password"
            />
          </div>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('end'),
              cm.gap(3),
              cm.sp('mt', 2),
            )}
          >
            <button
              type="button"
              onClick={() => {
                setShowPwModal(false)
                resetPw()
              }}
              className={cm.cn(BTN_OUTLINE())}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
            <button
              type="submit"
              disabled={pwStatus === 'pending'}
              className={cm.cn(BTN_PRIMARY())}
              data-mol-id="account-password-submit"
            >
              {pwStatus === 'pending'
                ? t('settings.changePasswordModal.changing', {}, { defaultValue: 'Changing…' })
                : t('settings.changePassword', {}, { defaultValue: 'Change password' })}
            </button>
          </div>
        </form>
      </LustraModal>

      {/* Delete-account modal */}
      <LustraModal
        open={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title={t('settings.deleteAccountModal.title', {}, { defaultValue: 'Delete account' })}
      >
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor({ var: '--photo-text-muted' }),
            cm.sp('mb', 4),
          )}
        >
          {t(
            'settings.deleteAccountModal.warning',
            {},
            {
              defaultValue:
                'This permanently deletes your account and all data. Enter your password to confirm.',
            },
          )}
        </p>
        {deleteError && (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mb', 4),
              cm.cornerRadius('lg'),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.bgColor({ var: '--photo-danger' }, 10),
              cm.textColor({ var: '--mol-color-error' }),
              cm.borderWidth(),
              cm.borderColor({ var: '--photo-danger' }, undefined, 30),
            )}
            data-mol-id="account-delete-error"
          >
            {deleteError}
          </p>
        )}
        <form
          onSubmit={handleDelete}
          className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(4))}
        >
          <div>
            <label htmlFor="delete-pw" className={cm.cn(LABEL())}>
              {t('settings.deleteAccountModal.password', {}, { defaultValue: 'Password' })}
            </label>
            <input
              id="delete-pw"
              type="password"
              value={deletePw}
              onChange={(e) => setDeletePw(e.target.value)}
              autoComplete="current-password"
              required
              className={cm.cn(FIELD())}
              data-mol-id="account-delete-password"
            />
          </div>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('end'),
              cm.gap(3),
              cm.sp('mt', 2),
            )}
          >
            <button
              type="button"
              onClick={() => setShowDeleteModal(false)}
              className={cm.cn(BTN_OUTLINE())}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
            <button
              type="submit"
              disabled={deleting}
              className={cm.cn(BTN_DANGER())}
              data-mol-id="account-delete-confirm"
            >
              {deleting
                ? t('settings.deleteAccountModal.deleting', {}, { defaultValue: 'Deleting…' })
                : t('settings.deleteAccount', {}, { defaultValue: 'Delete account' })}
            </button>
          </div>
        </form>
      </LustraModal>
    </div>
  )
}

export default AccountSettings
