import { type FormEvent, useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface NewVaultModalProps {
  onClose: () => void
  onCreated: (id: string) => void | Promise<void>
}

const ENVIRONMENTS = ['production', 'staging', 'development', 'test'] as const

export function NewVaultModal({ onClose, onCreated }: NewVaultModalProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [name, setName] = useState('')
  const [environment, setEnvironment] = useState<(typeof ENVIRONMENTS)[number]>('production')
  const [description, setDescription] = useState('')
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
    if (!name.trim()) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await http.post<{ id: string }>('/api/vaults', {
        name: name.trim(),
        environment,
        description: description.trim() || undefined,
      })
      const id = (res.data as { id?: string } | undefined)?.id
      if (!id) throw new Error('vault create returned no id')
      void track({ name: 'vault.created', properties: { vault_id: id, environment } })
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
      data-mol-id="new-vault-modal"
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
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-vault-title"
        className={cm.cn(cm.w('full'), cm.maxW('md'))}
      >
        <form
          onSubmit={submit}
          className={cm.cn(
            cm.display('flex'),
            cm.maxH('[calc(100vh-3rem)]'),
            cm.w('full'),
            cm.flexDirection('col'),
            cm.gap(4),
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
              id="new-vault-title"
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('lg'),
                cm.fontWeight('semibold'),
                'text-text',
              )}
            >
              {t('vaults.new.title', {}, { defaultValue: 'New vault' })}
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
            {t('form.name', {}, { defaultValue: 'Name' })}
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              data-mol-id="new-vault-name"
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
            {t('vaults.new.environment', {}, { defaultValue: 'Environment' })}
            <select
              value={environment}
              onChange={(e) => setEnvironment(e.target.value as (typeof ENVIRONMENTS)[number])}
              data-mol-id="new-vault-environment"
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
            >
              {ENVIRONMENTS.map((env) => (
                <option key={env} value={env}>
                  {env}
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
            {t('form.descriptionOptional', {}, { defaultValue: 'Description (optional)' })}
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              data-mol-id="new-vault-description"
              maxLength={2000}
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

          {error ? (
            <p
              data-mol-id="new-vault-error"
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
              disabled={submitting || !name.trim()}
              data-mol-id="new-vault-submit"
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
                : t('vaults.new.submit', {}, { defaultValue: 'Create vault' })}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default NewVaultModal
