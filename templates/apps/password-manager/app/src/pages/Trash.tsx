import { useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { useTrashedItems } from '../lib/api.js'
import { itemTypeLabel } from '../lib/itemTypeLabel.js'

function daysLeft(trashedAt: string | null | undefined): number {
  if (!trashedAt) return 30
  const then = new Date(trashedAt).getTime()
  const days = Math.floor((then + 30 * 86_400_000 - Date.now()) / 86_400_000)
  return Math.max(0, days)
}

export function Trash() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [refreshKey, setRefreshKey] = useState(0)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const trashed = useTrashedItems(refreshKey)

  const restore = async (id: string) => {
    setBusyId(id)
    setError(null)
    try {
      await http.post(`/api/items/${id}/restore`)
      void track({ name: 'credential.restored', properties: { item_id: id } })
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restore item')
    } finally {
      setBusyId(null)
    }
  }

  const purge = async (id: string) => {
    if (
      !confirm(
        t(
          'trash.confirmPurge',
          {},
          { defaultValue: 'Permanently delete this item? This cannot be undone.' },
        ),
      )
    )
      return
    setBusyId(id)
    setError(null)
    try {
      await http.delete(`/api/items/${id}`)
      void track({ name: 'credential.deleted', properties: { item_id: id } })
      setRefreshKey((k) => k + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to purge item')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('p', 4),
        cm.when({ from: 'md' }).sp('p', 8),
        cm.flex({ direction: 'col', gap: 'xl' }),
        cm.maxW('4xl'),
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
          {t('trash.eyebrow', {}, { defaultValue: 'Vault · Trash' })}
        </span>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('trash.heading', {}, { defaultValue: 'Recently deleted' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}>
          {t(
            'trash.subhead',
            {},
            {
              defaultValue:
                'Deleted items stay encrypted in the vault for 30 days. Restore or purge before the timer runs out.',
            },
          )}
        </p>
      </header>

      {error && (
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('error'))} data-testid="trash-error">
          {error}
        </p>
      )}

      <section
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
        {trashed.loading && (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('p', 4),
              cm.textCenter,
              cm.textColor('on-surface-variant'),
            )}
            data-testid="trash-loading"
          >
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        )}
        {!trashed.loading && trashed.data.length === 0 && (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('p', 6),
              cm.textCenter,
              cm.textColor('on-surface-variant'),
            )}
            data-testid="trash-empty"
          >
            {t('trash.empty', {}, { defaultValue: 'Trash is empty.' })}
          </p>
        )}
        {!trashed.loading && trashed.data.length > 0 && (
          <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))} data-testid="trash-list">
            {trashed.data.map((it) => {
              const days = daysLeft((it as { trashed_at?: string }).trashed_at)
              return (
                <li
                  key={it.id}
                  data-testid={`trash-item-${it.id}`}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('p', 4),
                    cm.flexDirection('col'),
                    cm.when({ from: 'sm' }).flexDirection('row'),
                    cm.when({ from: 'sm' }).justifyContent('between'),
                    cm.alignItems('start'),
                    cm.when({ from: 'sm' }).alignItems('center'),
                    cm.gap(3),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('primary-light', undefined, 20),
                    cm.bgColor('surface-container-low', 40),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                  )}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(9),
                        cm.h(9),
                        cm.cornerRadius('lg'),
                        cm.bgColor('error-light'),
                        cm.textColor('error'),
                      )}
                      aria-hidden="true"
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                        delete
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
                        {it.name}
                      </span>
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        {itemTypeLabel(t, it.type)}
                      </span>
                    </div>
                  </div>
                  <div
                    className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}
                  >
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.fontWeight('semibold'),
                        cm.textSize('xs'),
                        cm.cornerRadius('md'),
                        cm.sp('py', 0.5),
                        days <= 7
                          ? cm.cn(cm.bgColor('error-light'), cm.textColor('error'))
                          : cm.cn(cm.bgColor('primary-light'), cm.textColor('primary')),
                      )}
                    >
                      {t(
                        'trash.daysLeft',
                        { count: days },
                        { defaultValue: '{{count}} days left' },
                      )}
                    </span>
                    <button
                      onClick={() => restore(it.id)}
                      disabled={busyId === it.id}
                      type="button"
                      data-testid={`trash-restore-${it.id}`}
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.fontWeight('semibold'),
                        cm.textSize('xs'),
                        cm.cornerRadius('md'),
                        cm.sp('py', 1.5),
                        cm.bgColor('primary'),
                        cm.textColor('white'),
                        cm.when({ on: 'hover' }).bgColor('primary-hover'),
                        cm.transition('colors'),
                        cm.when({ on: 'disabled' }).opacity(60),
                      )}
                    >
                      {busyId === it.id
                        ? t('trash.working', {}, { defaultValue: '…' })
                        : t('trash.restore', {}, { defaultValue: 'Restore' })}
                    </button>
                    <button
                      onClick={() => purge(it.id)}
                      disabled={busyId === it.id}
                      type="button"
                      data-testid={`trash-purge-${it.id}`}
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.fontWeight('semibold'),
                        cm.textSize('xs'),
                        cm.cornerRadius('md'),
                        cm.sp('py', 1.5),
                        cm.bgColor('surface'),
                        cm.borderWidth(),
                        cm.borderColor('red-200'),
                        cm.textColor('error'),
                        cm.when({ on: 'hover' }).bgColor('error-light'),
                        cm.transition('colors'),
                        cm.when({ on: 'disabled' }).opacity(60),
                      )}
                    >
                      {t('trash.purge', {}, { defaultValue: 'Purge now' })}
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

export default Trash
