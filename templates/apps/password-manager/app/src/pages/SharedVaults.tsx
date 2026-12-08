import { useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { useVaults } from '../lib/api.js'

const ACCENTS = [
  () => getClassMap().bgColor('emerald-500'),
  () => getClassMap().bgColor('primary'),
  () => getClassMap().bgColor('amber-500'),
  () => getClassMap().bgColor('purple-500'),
  () => getClassMap().bgColor('cyan-500'),
  () => getClassMap().bgColor('pink-500'),
]

export function SharedVaults() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [creating, setCreating] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  const vaults = useVaults(refreshKey)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setCreating(true)
    setError(null)
    try {
      const res = await http.post<unknown>('/api/vaults', {
        name: name.trim(),
        description: description.trim(),
      })
      const created =
        res && typeof res === 'object' && 'data' in res
          ? (res as { data: { id?: string } }).data
          : (res as { id?: string } | undefined)
      void track({
        name: 'vault.created',
        properties: { vault_id: created?.id, has_description: Boolean(description.trim()) },
      })
      setName('')
      setDescription('')
      setShowForm(false)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create vault')
    } finally {
      setCreating(false)
    }
  }

  const inputClass = cm.cn(
    cm.w('full'),
    cm.sp('px', 4),
    cm.sp('py', 2),
    cm.textSize('sm'),
    cm.cornerRadius('lg'),
    cm.borderWidth(),
    cm.borderColor('primary-light', undefined, 40),
    cm.bgColor('surface'),
    cm.textColor('on-surface'),
    cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
    cm.when({ on: 'focus' }).outline('none'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringColor('primary', 30),
    cm.when({ on: 'focus' }).borderColor('primary'),
    cm.transition('all'),
  )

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
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.flexWrap('wrap'),
          cm.gap(4),
        )}
      >
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary-dark'),
            )}
          >
            {t('shared.eyebrow', {}, { defaultValue: 'Vault · Sharing' })}
          </span>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('shared.heading', {}, { defaultValue: 'Shared vaults' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}
          >
            {t(
              'shared.subhead',
              {},
              {
                defaultValue:
                  'Per-user envelope encryption keeps each shared vault sealed end-to-end across every member.',
              },
            )}
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          type="button"
          data-testid="shared-toggle-form"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            cm.bgColor('primary'),
            cm.textColor('white'),
            cm.when({ on: 'hover' }).bgColor('primary-hover'),
            cm.shadow('sm'),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
            {showForm ? 'close' : 'add'}
          </span>
          {showForm
            ? t('common.cancel', {}, { defaultValue: 'Cancel' })
            : t('shared.newVault', {}, { defaultValue: 'New shared vault' })}
        </button>
      </header>

      {showForm && (
        <form
          onSubmit={submit}
          data-testid="shared-create-form"
          className={cm.cn(
            cm.sp('p', 6),
            cm.flex({ direction: 'col', gap: 'sm' }),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('primary-light', undefined, 30),
            cm.shadow('sm'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('shared.formHeading', {}, { defaultValue: 'New shared vault' })}
          </h2>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('shared.namePlaceholder', {}, { defaultValue: 'Family secrets' })}
            className={inputClass}
            data-testid="shared-form-name"
            required
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t('shared.descPlaceholder', {}, { defaultValue: 'Optional description' })}
            className={inputClass}
            data-testid="shared-form-description"
          />
          {error && (
            <p
              className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}
              data-testid="shared-form-error"
            >
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={creating || !name.trim()}
            data-testid="shared-form-submit"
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
            {creating
              ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
              : t('shared.create', {}, { defaultValue: 'Create vault' })}
          </button>
        </form>
      )}

      {vaults.loading && (
        <p
          className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          data-testid="shared-loading"
        >
          {t('shared.loading', {}, { defaultValue: 'Loading vaults…' })}
        </p>
      )}

      {!vaults.loading && vaults.data.length === 0 && (
        <div
          data-testid="shared-empty"
          className={cm.cn(
            cm.sp('p', 6),
            cm.textCenter,
            cm.flex({ direction: 'col', gap: 'sm' }),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('primary-light', undefined, 40),
          )}
        >
          <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('shared.empty', {}, { defaultValue: 'You have not created any shared vaults yet.' })}
          </span>
        </div>
      )}

      {!vaults.loading && vaults.data.length > 0 && (
        <section
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
          )}
          data-testid="shared-list"
        >
          {vaults.data.map((v, i) => (
            <Link
              key={v.id}
              to={`/shared/${v.id}`}
              data-testid={`shared-vault-${v.id}`}
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.sp('p', 6),
                cm.accentCard({ tone: 'primary' }),
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.when({ on: 'hover' }).shadow('md'),
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.transition('all'),
                'group',
              )}
            >
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                  <span
                    className={cm.cn(
                      cm.w(3),
                      cm.h(3),
                      cm.cornerRadius('full'),
                      ACCENTS[i % ACCENTS.length](),
                    )}
                    aria-hidden="true"
                  />
                  <h3
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('lg'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                      cm.when({ group: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    {v.name}
                  </h3>
                </div>
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('xs'),
                    cm.cornerRadius('md'),
                    cm.sp('py', 0.5),
                    cm.bgColor('primary-light'),
                    cm.textColor('primary'),
                  )}
                >
                  {t('shared.role.owner', {}, { defaultValue: 'Owner' })}
                </span>
              </div>
              {v.description && (
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {v.description}
                </p>
              )}
            </Link>
          ))}
        </section>
      )}
    </div>
  )
}

export default SharedVaults
