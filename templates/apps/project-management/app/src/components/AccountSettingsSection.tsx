import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface AuthMe {
  id?: string
}

function AccountSettingsSection() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const cm = getClassMap()
  const http = useHttpClient()
  const { user, logout } = useAuth<AuthMe>()
  const [showPassword, setShowPassword] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [pwError, setPwError] = useState<string | null>(null)
  const [pwSaving, setPwSaving] = useState(false)
  const [pwSaved, setPwSaved] = useState(false)
  const [confirmEmail, setConfirmEmail] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const handleChangePassword = async () => {
    if (!newPassword || newPassword.length < 8) {
      setPwError(
        t(
          'accountSettings.passwordTooShort',
          {},
          { defaultValue: 'Password must be at least 8 characters.' },
        ),
      )
      return
    }
    if (!user?.id) {
      setPwError(
        t('accountSettings.passwordError', {}, { defaultValue: 'Could not change password.' }),
      )
      return
    }
    setPwSaving(true)
    setPwError(null)
    try {
      await http.patch(`/api/users/${user.id}/password`, {
        currentPassword,
        newPassword,
      })
      setPwSaved(true)
      setCurrentPassword('')
      setNewPassword('')
      setTimeout(() => {
        setPwSaved(false)
        setShowPassword(false)
      }, 1500)
    } catch (err) {
      setPwError(
        err instanceof Error
          ? err.message
          : t('accountSettings.passwordError', {}, { defaultValue: 'Could not change password.' }),
      )
    } finally {
      setPwSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!user?.id) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await http.delete(`/api/users/${user.id}`)
      try {
        await logout()
      } catch (_error) {
        // Ignore logout errors — user row is gone, redirect anyway.
      }
      navigate('/signup')
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : t('accountSettings.deleteError', {}, { defaultValue: 'Could not delete account.' }),
      )
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section
      className={cm.cn(
        cm.sp('p', 10),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
      )}
      data-testid="account-settings"
    >
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'xl' }),
          cm.when({ from: 'md' }).flexDirection('row'),
        )}
      >
        <div className={cm.cn(cm.w('full'), cm.stack(2), cm.when({ from: 'md' }).w('1/3'))}>
          <h3
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('bold'),
              cm.textColor('on-background'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('accountSettingsSection.heading', {}, { defaultValue: 'Account & Security' })}
          </h3>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'accountSettingsSection.description',
              {},
              { defaultValue: 'Manage your security credentials and account status.' },
            )}
          </p>
        </div>
        <div className={cm.cn(cm.w('full'), cm.stack(8), cm.when({ from: 'md' }).w('2/3'))}>
          <div className={cm.flex({ align: 'center', justify: 'between' })}>
            <div>
              <p className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-background'))}>
                {t('auth.login.password', {}, { defaultValue: 'Password' })}
              </p>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'accountSettingsSection.passwordDescription',
                  {},
                  { defaultValue: 'Use at least 8 characters with a mix of letters and numbers.' },
                )}
              </p>
            </div>
            <button
              type="button"
              data-testid="account-change-password-toggle"
              onClick={() => setShowPassword((v) => !v)}
              className={cm.cn(
                cm.sp('px', 6),
                cm.sp('py', 2),
                cm.fontWeight('semibold'),
                cm.textPrimary,
                cm.cornerRadius('lg'),
                cm.bgColor('surface-container-low'),
                cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                cm.transition('colors'),
              )}
            >
              {t('settings.changePasswordModal.title', {}, { defaultValue: 'Change Password' })}
            </button>
          </div>

          {showPassword && (
            <div
              className={cm.cn(
                cm.stack(4),
                cm.sp('p', 6),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
              )}
            >
              {pwError && (
                <p
                  role="alert"
                  className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
                  data-testid="account-password-error"
                >
                  {pwError}
                </p>
              )}
              <div className={cm.stack(2)}>
                <label
                  htmlFor="account-current-password"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                  )}
                >
                  {t(
                    'settings.changePasswordModal.currentPassword',
                    {},
                    { defaultValue: 'Current Password' },
                  )}
                </label>
                <input
                  id="account-current-password"
                  data-testid="account-current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className={cm.cn(
                    cm.w('full'),
                    cm.h(11),
                    cm.sp('px', 4),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface'),
                    cm.outline('none'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary'),
                  )}
                />
              </div>
              <div className={cm.stack(2)}>
                <label
                  htmlFor="account-new-password"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                  )}
                >
                  {t(
                    'settings.changePasswordModal.newPassword',
                    {},
                    { defaultValue: 'New Password' },
                  )}
                </label>
                <input
                  id="account-new-password"
                  data-testid="account-new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={cm.cn(
                    cm.w('full'),
                    cm.h(11),
                    cm.sp('px', 4),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface'),
                    cm.outline('none'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary'),
                  )}
                />
              </div>
              <div className={cm.cn(cm.flex({ justify: 'end', gap: 'md', align: 'center' }))}>
                {pwSaved && (
                  <span
                    className={cm.cn(cm.textSize('sm'), cm.textColor('success'))}
                    role="status"
                    data-testid="account-password-saved"
                  >
                    {t('common.saved', {}, { defaultValue: 'Saved' })}
                  </span>
                )}
                <button
                  type="button"
                  data-testid="account-change-password-submit"
                  disabled={pwSaving || !newPassword}
                  onClick={handleChangePassword}
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 2.5),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('lg'),
                    cm.textColor('on-primary'),
                    'indigo-gradient',
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                >
                  {pwSaving
                    ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                    : t(
                        'auth.resetPassword.updatePassword',
                        {},
                        { defaultValue: 'Update password' },
                      )}
                </button>
              </div>
            </div>
          )}

          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.cornerRadius('xl'),
              cm.bgColor('error-container', 30),
            )}
          >
            <div>
              <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('error'))}>
                {t('accountSettingsSection.dangerZoneTitle', {}, { defaultValue: 'Danger Zone' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mt', 1),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'accountSettingsSection.deleteWarning',
                  {},
                  {
                    defaultValue:
                      'Once you delete your account, there is no going back. Please be certain.',
                  },
                )}
              </p>
            </div>
            {!showDelete ? (
              <div>
                <button
                  type="button"
                  data-testid="account-delete-toggle"
                  onClick={() => setShowDelete(true)}
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('error'),
                    cm.textColor('on-error'),
                    cm.when({ on: 'hover' }).bgColor('error', 90),
                    cm.transition('colors'),
                  )}
                >
                  {t('settings.deleteAccount', {}, { defaultValue: 'Delete account' })}
                </button>
              </div>
            ) : (
              <div className={cm.stack(3)}>
                {deleteError && (
                  <p
                    role="alert"
                    className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
                    data-testid="account-delete-error"
                  >
                    {deleteError}
                  </p>
                )}
                <label
                  htmlFor="account-delete-confirm"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                  )}
                >
                  {t(
                    'accountSettings.confirmEmailLabel',
                    {},
                    { defaultValue: 'Type DELETE to confirm' },
                  )}
                </label>
                <input
                  id="account-delete-confirm"
                  data-testid="account-delete-confirm"
                  type="text"
                  value={confirmEmail}
                  onChange={(e) => setConfirmEmail(e.target.value)}
                  className={cm.cn(
                    cm.w('full'),
                    cm.h(11),
                    cm.sp('px', 4),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface'),
                    cm.outline('none'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('error'),
                  )}
                />
                <div className={cm.cn(cm.flex({ justify: 'end', gap: 'md' }))}>
                  <button
                    type="button"
                    data-testid="account-delete-cancel"
                    onClick={() => {
                      setShowDelete(false)
                      setConfirmEmail('')
                      setDeleteError(null)
                    }}
                    className={cm.cn(
                      cm.sp('px', 5),
                      cm.sp('py', 2.5),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('lg'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                    )}
                  >
                    {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                  </button>
                  <button
                    type="button"
                    data-testid="account-delete-confirm-button"
                    disabled={deleting || confirmEmail !== 'DELETE' || !user?.id}
                    onClick={handleDelete}
                    className={cm.cn(
                      cm.sp('px', 5),
                      cm.sp('py', 2.5),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('lg'),
                      cm.textColor('on-error'),
                      cm.bgColor('error'),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                  >
                    {deleting
                      ? t('common.deletingEllipsis', {}, { defaultValue: 'Deleting…' })
                      : t(
                          'accountSettings.confirmDelete',
                          {},
                          { defaultValue: 'Permanently delete' },
                        )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export default AccountSettingsSection
export { AccountSettingsSection }
