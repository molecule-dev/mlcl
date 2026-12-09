import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { VaultHeroCard } from '../components/VaultHeroCard.js'
import { type VaultItem, VaultItemRow } from '../components/VaultItemRow.js'
import { useSecurityFindings, useVaultItems, type VaultItemSummary } from '../lib/api.js'
import { matchesVaultFilter, type VaultFilterId } from '../lib/vaultFilters.js'

const FILTERS: { id: VaultFilterId; labelKey: string; defaultLabel: string }[] = [
  { id: 'all', labelKey: 'vault.filter.all', defaultLabel: 'All' },
  { id: 'weak', labelKey: 'vault.filter.weak', defaultLabel: 'Weak' },
  { id: 'reused', labelKey: 'vault.filter.reused', defaultLabel: 'Reused' },
  { id: 'shared', labelKey: 'vault.filter.shared', defaultLabel: 'Shared' },
  { id: 'favorite', labelKey: 'vault.filter.favorite', defaultLabel: 'Favorites' },
]

function categoryFromType(t: string): VaultItem['category'] {
  if (t === 'card') return 'card'
  if (t === 'identity') return 'identity'
  if (t === 'note') return 'note'
  if (t === 'api_key') return 'api'
  if (t === 'ssh_key') return 'api'
  if (t === 'wifi') return 'wifi'
  return 'login'
}

function initialsOf(name: string): string {
  const parts = name.split(/[\s./-]+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  if (parts[0]) return parts[0].slice(0, 2).toUpperCase()
  return '??'
}

function relativeTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso).getTime()
  const diff = Date.now() - d
  if (diff < 60_000) return 'Just now'
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)}m ago`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`
  return `${Math.floor(diff / 86_400_000)}d ago`
}

export function Vault() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const listRoute = useListRoute({ filters: { category: {}, search: {} } })
  const [filter, setFilter] = useState<VaultFilterId>('all')
  const [refreshKey] = useState(0)

  const categoryParam = listRoute.filters.category ?? null
  const folderParam = (searchParams.get('folder') ?? '').trim()
  const searchParam = (listRoute.filters.search ?? '').trim()
  const items = useVaultItems(
    {
      type:
        categoryParam === 'card'
          ? 'card'
          : categoryParam === 'identity'
            ? 'identity'
            : categoryParam === 'note'
              ? 'note'
              : categoryParam === 'api'
                ? 'api_key,ssh_key'
                : categoryParam === 'wifi'
                  ? 'wifi'
                  : categoryParam === 'login'
                    ? 'login'
                    : undefined,
      folder: folderParam || undefined,
      is_trashed: false,
      search: searchParam || undefined,
    },
    refreshKey,
  )
  const findings = useSecurityFindings(refreshKey)

  const findingsByItem = useMemo(() => {
    const map = new Map<string, Set<string>>()
    for (const f of findings.data) {
      if (!f.item_id) continue
      const set = map.get(f.item_id) ?? new Set<string>()
      set.add(f.kind)
      map.set(f.item_id, set)
    }
    return map
  }, [findings.data])

  const visible: VaultItem[] = useMemo(() => {
    return items.data
      .map((it: VaultItemSummary): VaultItem & { _kinds: Set<string> } => {
        const kinds = findingsByItem.get(it.id) ?? new Set<string>()
        const isWeak = kinds.has('weak')
        const isReused = kinds.has('reused')
        // Strength: 1 if weak finding, 2 if reused, 4 otherwise
        const strength: 1 | 2 | 3 | 4 | null =
          it.type === 'card' || it.type === 'identity' || it.type === 'note'
            ? null
            : isWeak
              ? 1
              : isReused
                ? 2
                : 4
        return {
          id: it.id,
          name: it.name,
          username: it.username ?? '',
          category: categoryFromType(it.type),
          strength,
          shared: false,
          favorite: it.favorite,
          lastUsed: relativeTime(it.updated_at),
          initials: initialsOf(it.name),
          icon: it.icon ?? undefined,
          weakHighlight: isWeak,
          _kinds: kinds,
        }
      })
      .filter((row) =>
        matchesVaultFilter(
          {
            strength: row.strength,
            weak: Boolean(row.weakHighlight),
            reused: row._kinds.has('reused'),
            shared: row.shared,
            favorite: row.favorite,
          },
          filter,
        ),
      )
  }, [items.data, findingsByItem, filter])

  const counts = useMemo(() => {
    const all = items.data.length
    const weakIds = new Set<string>()
    const reusedIds = new Set<string>()
    for (const f of findings.data) {
      if (!f.item_id || f.dismissed) continue
      if (f.kind === 'weak') weakIds.add(f.item_id)
      if (f.kind === 'reused') reusedIds.add(f.item_id)
    }
    const favorite = items.data.filter((it) => it.favorite).length
    return { all, weak: weakIds.size, reused: reusedIds.size, shared: 0, favorite }
  }, [items.data, findings.data])

  const strengthScore = useMemo(() => {
    if (counts.all === 0) return 100
    const flagged = counts.weak + counts.reused
    return Math.max(0, Math.min(100, Math.round(100 - (flagged / counts.all) * 100)))
  }, [counts])

  return (
    <div
      className={cm.cn(
        cm.sp('p', 4),
        cm.when({ from: 'md' }).sp('p', 8),
        cm.flex({ direction: 'col', gap: 'xl' }),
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
            {t('vault.eyebrow', {}, { defaultValue: 'Vault' })}
          </span>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('vault.heading', {}, { defaultValue: 'All items' })}
            <span
              data-testid="vault-total-count"
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('normal'),
                cm.textColor('on-surface-variant'),
                cm.sp('ml', 2),
              )}
            >
              · {counts.all}
            </span>
          </h1>
        </div>
        <button
          type="button"
          onClick={() => navigate('/vault/new')}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.bgColor('primary'),
            cm.when({ on: 'hover' }).bgColor('primary-hover'),
            cm.textColor('white'),
            cm.cornerRadius('lg'),
            cm.shadow('sm'),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
            add
          </span>
          {t('vault.newItem', {}, { defaultValue: 'New item' })}
        </button>
      </header>

      <VaultHeroCard
        itemCount={counts.all}
        strengthScore={strengthScore}
        syncedLabel={t(
          'vault.syncedLabel',
          { count: counts.all },
          { defaultValue: '{{count}} items · vault sync up to date' },
        )}
      />

      <section
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.flexWrap('wrap'),
          cm.gap(4),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}>
          {FILTERS.map((pill) => {
            const active = filter === pill.id
            const count = counts[pill.id] ?? 0
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilter(pill.id)}
                data-testid={`vault-filter-${pill.id}`}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 3),
                  cm.fontWeight('medium'),
                  cm.textSize('xs'),
                  cm.cornerRadius('full'),
                  cm.sp('py', 2),
                  cm.minH({ px: 40 }),
                  cm.transition('colors'),
                  active
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('white'))
                    : cm.cn(
                        cm.bgColor('surface'),
                        cm.borderWidth(),
                        cm.borderColor('primary-light', undefined, 40),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).borderColor('primary'),
                      ),
                )}
              >
                {t(pill.labelKey, {}, { defaultValue: pill.defaultLabel })}
                <span
                  className={cm.cn(
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 10 }),
                    cm.sp('px', 1.5),
                    active
                      ? cm.cn(cm.bgColor('surface', 20), cm.textColor('white'))
                      : cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant')),
                  )}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
            sort
          </span>
          {t('vault.sortBy', {}, { defaultValue: 'Sort by: Last used' })}
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 4),
          cm.flex({ direction: 'col', gap: 'xs' }),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('primary-light', undefined, 30),
          cm.shadow('sm'),
          cm.overflow('hidden', 'x'),
        )}
      >
        {/* Desktop column captions — hidden on mobile where rows collapse
            to a compact two-line layout. */}
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'lg' }),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('semibold'),
            cm.textSize('xs'),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('surface-container'),
          )}
        >
          <span className={cm.cn(cm.w(9))} aria-hidden="true" />
          <span className={cm.cn(cm.flex1)}>
            {t('vault.col.item', {}, { defaultValue: 'Item' })}
          </span>
          <span className={cm.cn(cm.w({ px: 120 }))}>
            {t('form.category', {}, { defaultValue: 'Category' })}
          </span>
          <span className={cm.cn(cm.w({ px: 100 }))}>
            {t('vault.col.strength', {}, { defaultValue: 'Strength' })}
          </span>
          <span className={cm.cn(cm.w(6), cm.textAlign('center'))}>
            {t('vault.col.shared', {}, { defaultValue: '' })}
          </span>
          <span className={cm.cn(cm.w(20), cm.textAlign('right'))}>
            {t('vault.col.lastUsed', {}, { defaultValue: 'Last Used' })}
          </span>
          <span className={cm.cn(cm.w({ px: 18 }))} aria-hidden="true" />
        </div>
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))} data-testid="vault-list">
          {items.loading ? (
            <p
              className={cm.cn(
                cm.sp('p', 6),
                cm.textCenter,
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('vault.loading', {}, { defaultValue: 'Loading vault…' })}
            </p>
          ) : visible.length === 0 ? (
            <div
              className={cm.cn(
                cm.sp('p', 8),
                cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
              )}
              data-testid="vault-empty"
            >
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {counts.all === 0
                  ? t(
                      'vault.emptyAll',
                      {},
                      { defaultValue: 'Your vault is empty. Add your first item.' },
                    )
                  : t('vault.empty', {}, { defaultValue: 'No items match this filter.' })}
              </p>
              {counts.all === 0 && (
                <Link
                  to="/vault/new"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 4),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('lg'),
                    cm.sp('py', 2),
                    cm.minH({ px: 40 }),
                    cm.bgColor('primary'),
                    cm.textColor('white'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.transition('colors'),
                  )}
                >
                  {t('vault.empty.add', {}, { defaultValue: 'Add an item' })}
                </Link>
              )}
            </div>
          ) : (
            visible.map((it) => (
              <div key={it.id} data-testid={`vault-item-row-${it.id}`}>
                <VaultItemRow item={it} />
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  )
}

export default Vault
