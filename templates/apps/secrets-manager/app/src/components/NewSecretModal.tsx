import { type FormEvent, useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface NewSecretModalProps {
  vaultId: string
  defaultEnvironment?: 'production' | 'staging' | 'development' | 'test'
  onClose: () => void
  onCreated: (id: string) => void | Promise<void>
}

const ENVIRONMENTS = ['production', 'staging', 'development', 'test'] as const
const KINDS = ['token', 'cert', 'db-credential', 'api-key', 'other'] as const

export function NewSecretModal({
  vaultId,
  defaultEnvironment,
  onClose,
  onCreated,
}: NewSecretModalProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [name, setName] = useState('')
  const [key, setKey] = useState('')
  const [value, setValue] = useState('')
  const [kind, setKind] = useState<(typeof KINDS)[number]>('token')
  const [environment, setEnvironment] = useState<(typeof ENVIRONMENTS)[number]>(
    defaultEnvironment ?? 'production',
  )
  const [rotationDays, setRotationDays] = useState('0')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !key.trim() || !value) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await http.post<{ id: string }>('/api/secrets', {
        vault_id: vaultId,
        name: name.trim(),
        key: key.trim(),
        value,
        kind,
        environment,
        rotation_days: Number.parseInt(rotationDays, 10) || 0,
      })
      const id = (res.data as { id?: string } | undefined)?.id
      if (!id) throw new Error('secret create returned no id')
      // Metadata only — never the secret value (or key name) in telemetry.
      void track({
        name: 'secret.created',
        properties: { secret_id: id, vault_id: vaultId, kind, environment },
      })
      await onCreated(id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'create failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      role="presentation"
      data-mol-id="new-secret-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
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
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-secret-title"
        className={cm.cn(cm.w('full'), cm.maxW('lg'))}
      >
        <form
          onSubmit={submit}
          className={cm.cn(
            cm.display('flex'),
            cm.maxH('[calc(100vh-3rem)]'),
            cm.w('full'),
            cm.flexDirection('col'),
            cm.gap(3),
            cm.overflow('auto', 'y'),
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
              id="new-secret-title"
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('lg'),
                cm.fontWeight('semibold'),
                'text-text',
              )}
            >
              {t('secrets.new.title', {}, { defaultValue: 'New secret' })}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('common.close', {}, { defaultValue: 'Close' })}
              className={cm.cn('text-muted hover:text-text')}
            >
              <span aria-hidden="true" className="material-symbols-outlined">
                close
              </span>
            </button>
          </div>

          <label
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(1),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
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
              data-mol-id="new-secret-name"
              required
              maxLength={120}
              className={cm.cn(
                cm.h(9),
                cm.w('full'),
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
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              'text-muted',
            )}
          >
            {t('secrets.new.key', {}, { defaultValue: 'Key' })}
            <input
              type="text"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              data-mol-id="new-secret-key"
              required
              maxLength={120}
              placeholder="STRIPE_SECRET_KEY"
              className={cm.cn(
                cm.h(9),
                cm.w('full'),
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
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              'text-muted',
            )}
          >
            {t('secrets.new.value', {}, { defaultValue: 'Value (encrypted at rest)' })}
            <textarea
              value={value}
              onChange={(e) => setValue(e.target.value)}
              data-mol-id="new-secret-value"
              required
              rows={3}
              className={cm.cn(
                cm.w('full'),
                cm.cornerRadius('md'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.bgColor('background'),
                cm.sp('px', 3),
                cm.sp('py', 2),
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

          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.gap(3),
              cm.when({ from: 'sm' }).gridColumns(3),
            )}
          >
            <label
              className={cm.cn(
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.gap(1),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                'text-muted',
              )}
            >
              {t('form.kind', {}, { defaultValue: 'Kind' })}
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as (typeof KINDS)[number])}
                data-mol-id="new-secret-kind"
                className={cm.cn(
                  cm.h(9),
                  cm.w('full'),
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.bgColor('background'),
                  cm.sp('px', 2),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                  'text-text',
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.when({ on: 'focus' }).ring(1),
                  cm.when({ on: 'focus' }).ringColor('primary'),
                )}
              >
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
            <label
              className={cm.cn(
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.gap(1),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                'text-muted',
              )}
            >
              {t('secrets.new.environment', {}, { defaultValue: 'Env' })}
              <select
                value={environment}
                onChange={(e) => setEnvironment(e.target.value as (typeof ENVIRONMENTS)[number])}
                data-mol-id="new-secret-environment"
                className={cm.cn(
                  cm.h(9),
                  cm.w('full'),
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.bgColor('background'),
                  cm.sp('px', 2),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                  'text-text',
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.when({ on: 'focus' }).ring(1),
                  cm.when({ on: 'focus' }).ringColor('primary'),
                )}
              >
                {ENVIRONMENTS.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
            </label>
            <label
              className={cm.cn(
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.gap(1),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                'text-muted',
              )}
            >
              {t('secrets.new.rotationDays', {}, { defaultValue: 'Rotate (d)' })}
              <input
                type="number"
                min={0}
                max={3650}
                value={rotationDays}
                onChange={(e) => setRotationDays(e.target.value)}
                data-mol-id="new-secret-rotation-days"
                className={cm.cn(
                  cm.h(9),
                  cm.w('full'),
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
          </div>

          {error ? (
            <p
              data-mol-id="new-secret-error"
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
              {error}
            </p>
          ) : null}

          <div
            className={cm.cn(
              cm.sp('mt', 2),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('end'),
              cm.gap(2),
            )}
          >
            <button
              type="button"
              onClick={onClose}
              className={cm.cn(
                cm.display('inline-flex'),
                cm.h(8),
                cm.alignItems('center'),
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.bgColor('surface'),
                cm.sp('px', 3),
                cm.fontFamily('headline'),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                'text-text',
                cm.transition('colors'),
                cm.when({ on: 'hover' }).borderColor('primary'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
            <button
              type="submit"
              disabled={submitting || !name.trim() || !key.trim() || !value}
              data-mol-id="new-secret-submit"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.h(8),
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
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {submitting
                ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                : t('secrets.new.submit', {}, { defaultValue: 'Create secret' })}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default NewSecretModal
