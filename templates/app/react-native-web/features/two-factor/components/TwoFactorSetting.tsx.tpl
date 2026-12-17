import { useEffect, useState } from 'react'
import type { UserProfile } from '@molecule/app-auth'
import { serverErrorMessage } from '@molecule/app-http'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { Alert, Button, Flex, FormArea, Input, Modal } from '@molecule/app-ui-react-native'
import { getClassMap } from '@molecule/app-ui'

/** The enrollment data `POST /users/:id/verify-two-factor` answers `{ action: 'setup' }` with. */
interface TwoFactorSetup {
  QRImageUrl?: string
  keyUrl?: string
  secret?: string
}

interface TwoFactorEnableResponse {
  twoFactorEnabled?: boolean
  recoveryCodes?: string[]
}

/**
 * Two-factor authentication setting, over the user resource's
 * `POST /users/:id/verify-two-factor` (the bonded two-factor provider):
 * Enable confirms the current password (`{ action: 'setup', password }`),
 * shows the QR code and secret, then verifies the authenticator code
 * (`{ action: 'enable', token }`) and displays returned recovery codes.
 * Disable takes a current code and password (`{ action: 'disable', token, password }`).
 * The current status is read from `/users/me`.
 */
export function TwoFactorSetting() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<UserProfile>()
  const http = useHttpClient()

  const [enabled, setEnabled] = useState(false)
  const [mode, setMode] = useState<null | 'enable' | 'disable' | 'recovery'>(null)
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null)
  const [token, setToken] = useState('')
  const [password, setPassword] = useState('')
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    http
      .get<{ props?: { twoFactorEnabled?: boolean }; twoFactorEnabled?: boolean }>('/users/me')
      .then((response) => {
        const body = response.data
        if (!cancelled) setEnabled(Boolean((body?.props ?? body)?.twoFactorEnabled))
      })
      .catch((_error) => {
        // The status read is best-effort: the setting shows as off until it answers.
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const close = () => {
    setMode(null)
    setSetup(null)
    setToken('')
    setPassword('')
    setRecoveryCodes([])
    setError('')
  }

  const startEnable = () => {
    setError('')
    setSetup(null)
    setToken('')
    setPassword('')
    setMode('enable')
  }

  const requestSetup = async () => {
    if (!password) {
      setError(
        t('settings.currentPasswordRequired', undefined, {
          defaultValue: 'Enter your current password.',
        }),
      )
      return
    }
    setError('')
    setLoading(true)
    try {
      const response = await http.post<TwoFactorSetup>(`/users/${user?.id}/verify-two-factor`, {
        action: 'setup',
        password,
      })
      setSetup(response.data)
    } catch (err) {
      setError(
        serverErrorMessage(err) ??
          t('settings.twoFactorUnavailable', undefined, {
            defaultValue: 'Two-factor authentication is not available for this app.',
          }),
      )
    } finally {
      setLoading(false)
    }
  }

  const submit = async () => {
    if (mode !== 'enable' && mode !== 'disable') return
    if (mode === 'disable' && !password) {
      setError(
        t('settings.currentPasswordRequired', undefined, {
          defaultValue: 'Enter your current password.',
        }),
      )
      return
    }
    setError('')
    setLoading(true)
    try {
      const response = await http.post<TwoFactorEnableResponse>(
        `/users/${user?.id}/verify-two-factor`,
        {
          action: mode,
          token,
          ...(mode === 'disable' ? { password } : {}),
        },
      )
      setEnabled(mode === 'enable')
      const codes =
        mode === 'enable' && Array.isArray(response.data?.recoveryCodes)
          ? response.data.recoveryCodes.filter((code) => typeof code === 'string')
          : []
      if (codes.length > 0) {
        setSetup(null)
        setToken('')
        setPassword('')
        setError('')
        setRecoveryCodes(codes)
        setMode('recovery')
      } else {
        close()
      }
    } catch (err) {
      setError(
        serverErrorMessage(err) ??
          t('settings.twoFactorInvalidCode', undefined, { defaultValue: 'Invalid code' }),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Flex align="center" justify="between">
        <span className={cm.textSize('sm')}>
          {t('settings.twoFactor')}
          {enabled && (
            <span className={cm.cn(cm.textSize('xs'), cm.textSubtle, cm.sp('ml', 2))}>
              {t('settings.twoFactorOn', undefined, { defaultValue: 'On' })}
            </span>
          )}
        </span>
        {enabled ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setError('')
              setToken('')
              setPassword('')
              setMode('disable')
            }}
          >
            {t('settings.twoFactorDisable', undefined, { defaultValue: 'Disable' })}
          </Button>
        ) : (
          <Button variant="outline" size="sm" onClick={startEnable}>
            {t('settings.twoFactorEnable', undefined, { defaultValue: 'Enable' })}
          </Button>
        )}
      </Flex>

      <Modal
        open={mode !== null}
        onClose={close}
        title={
          mode === 'recovery'
            ? t('settings.twoFactorRecoveryCodesTitle', undefined, {
                defaultValue: 'Recovery codes',
              })
            : mode === 'disable'
              ? t('settings.twoFactorDisableTitle', undefined, {
                  defaultValue: 'Disable two-factor authentication',
                })
              : t('settings.twoFactorEnableTitle', undefined, {
                  defaultValue: 'Enable two-factor authentication',
                })
        }
      >
        {error && (
          <Alert status="error" className={cm.sp('mb', 4)}>
            {error}
          </Alert>
        )}
        {mode === 'enable' && !setup && (
          <FormArea as="form" onSubmit={requestSetup} className={cm.stack(4)}>
            <Input
              id="two-factor-setup-password"
              type="password"
              name="password"
              label={t('settings.twoFactorPassword', undefined, {
                defaultValue: 'Current password',
              })}
              value={password}
              onValueChange={setPassword}
              autoComplete="current-password"
              required
            />
            <Button type="submit" fullWidth loading={loading}>
              {t('settings.continue', undefined, { defaultValue: 'Continue' })}
            </Button>
          </FormArea>
        )}
        {mode === 'enable' && setup?.QRImageUrl && (
          <div className={cm.cn(cm.stack(2), cm.sp('mb', 4))}>
            <p className={cm.textSize('sm')}>
              {t('settings.twoFactorScan', undefined, {
                defaultValue:
                  'Scan this code with your authenticator app, then enter the 6-digit code.',
              })}
            </p>
            <img
              src={setup.QRImageUrl}
              alt={t('settings.twoFactorQrAlt', undefined, { defaultValue: 'Two-factor QR code' })}
              width={192}
              height={192}
            />
            {setup.secret && <code className={cm.textSize('xs')}>{setup.secret}</code>}
          </div>
        )}
        {mode === 'recovery' && (
          <div className={cm.stack(4)}>
            <p className={cm.textSize('sm')}>
              {t('settings.twoFactorRecoveryCodes', undefined, {
                defaultValue:
                  'Save these recovery codes somewhere safe. Each code can be used once.',
              })}
            </p>
            <ul className={cm.stack(1)}>
              {recoveryCodes.map((code) => (
                <li key={code}>
                  <code className={cm.textSize('sm')}>{code}</code>
                </li>
              ))}
            </ul>
            <Button fullWidth onClick={close}>
              {t('settings.done', undefined, { defaultValue: 'Done' })}
            </Button>
          </div>
        )}
        {(mode === 'disable' || (mode === 'enable' && setup)) && (
          <FormArea as="form" onSubmit={submit} className={cm.stack(4)}>
            <Input
              id="two-factor-code"
              type="text"
              name="token"
              label={t('settings.twoFactorCode', undefined, {
                defaultValue: 'Authentication code',
              })}
              value={token}
              onValueChange={setToken}
              autoComplete="one-time-code"
              required
            />
            {mode === 'disable' && (
              <Input
                id="two-factor-password"
                type="password"
                name="password"
                label={t('settings.twoFactorPassword', undefined, {
                  defaultValue: 'Current password',
                })}
                value={password}
                onValueChange={setPassword}
                autoComplete="current-password"
                required
              />
            )}
            <Button
              type="submit"
              color={mode === 'disable' ? 'error' : undefined}
              fullWidth
              loading={loading}
            >
              {mode === 'disable'
                ? t('settings.twoFactorDisable', undefined, { defaultValue: 'Disable' })
                : t('settings.twoFactorVerify', undefined, { defaultValue: 'Verify & enable' })}
            </Button>
          </FormArea>
        )}
      </Modal>
    </>
  )
}
