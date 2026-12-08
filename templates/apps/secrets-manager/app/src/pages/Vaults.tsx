import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { NewVaultModal } from '../components/NewVaultModal.js'
import { SecretsManagerLayout } from '../components/SecretsManagerLayout.js'
import { SecretStatusPill } from '../components/SecretStatusPill.js'
import { VaultCard, type VaultCardData } from '../components/VaultCard.js'

interface VaultApi {
  id: string
  name: string
  slug?: string | null
  description?: string | null
  environment: 'production' | 'staging' | 'development' | 'test'
  secrets_count?: number | null
  members_count?: number | null
  next_rotation?: string | null
  updated_at?: string | null
}

const toCardEnv = (env: VaultApi['environment']): VaultCardData['environment'] => {
  if (env === 'production' || env === 'staging') return env
  return 'dev'
}

// Turn the vault's computed next_rotation date (soonest secret due) into a
// friendly hint + tone: past-due surfaces as an "overdue" expired pill.
const rotationHint = (
  iso: string | null | undefined,
): { text: string; tone: 'expiring' | 'expired' } | null => {
  if (!iso) return null
  const due = new Date(iso).getTime()
  if (Number.isNaN(due)) return null
  const days = Math.round((due - Date.now()) / 86_400_000)
  if (days < 0) return { text: 'overdue', tone: 'expired' }
  if (days === 0) return { text: 'due today', tone: 'expiring' }
  if (days === 1) return { text: 'in 1 day', tone: 'expiring' }
  return { text: `in ${days} days`, tone: 'expiring' }
}

const shape = (v: VaultApi): VaultCardData => {
  const rotation = rotationHint(v.next_rotation)
  return {
    id: v.id,
    name: v.name,
    path: v.slug ?? v.name,
    environment: toCardEnv(v.environment),
    secretCount: Number(v.secrets_count ?? 0),
    memberCount: Number(v.members_count ?? 0),
    nextRotation: rotation?.text,
    rotationTone: rotation?.tone ?? 'active',
    lastEvent: v.updated_at ? `Updated ${new Date(v.updated_at).toLocaleString()}` : undefined,
  }
}

type EnvFilter = 'all' | 'production' | 'staging' | 'dev'

export function Vaults() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const listRoute = useListRoute({ filters: { q: {} } })
  const query = (listRoute.filters.q ?? '').toLowerCase().trim()
  const [vaults, setVaults] = useState<VaultCardData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [envFilter, setEnvFilter] = useState<EnvFilter>('all')
  const [showNew, setShowNew] = useState(false)

  const reload = async () => {
    try {
      const res = await http.get<VaultApi[]>('/api/vaults')
      const arr = Array.isArray(res.data) ? res.data : []
      setVaults(arr.map(shape))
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

  const visible = useMemo(() => {
    let rows = envFilter === 'all' ? vaults : vaults.filter((v) => v.environment === envFilter)
    if (query) {
      rows = rows.filter(
        (v) => v.name.toLowerCase().includes(query) || (v.path ?? '').toLowerCase().includes(query),
      )
    }
    return rows
  }, [vaults, envFilter, query])
  const totalSecrets = vaults.reduce((acc, v) => acc + v.secretCount, 0)
  const expiring = vaults.filter(
    (v) => v.rotationTone === 'expiring' || v.rotationTone === 'expired',
  ).length
  const revoked = vaults.filter((v) => v.rotationTone === 'revoked').length

  return (
    <SecretsManagerLayout
      topAction={
        <button
          type="button"
          onClick={() => setShowNew(true)}
          data-mol-id="vaults-new-button"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.h(8),
            cm.alignItems('center'),
            cm.gap(1),
            cm.cornerRadius('default'),
            cm.bgColor('primary'),
            cm.sp('px', 3),
            cm.fontFamily('headline'),
            cm.textSize({ px: 12 }),
            cm.fontWeight('bold'),
            cm.textColor('on-primary'),
            cm.transition('colors'),
            cm.when({ on: 'hover' }).bgColor('primary', 90),
          )}
        >
          <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
            add
          </span>
          {t('vaults.newVault', {}, { defaultValue: 'New vault' })}
        </button>
      }
    >
      <div
        className={cm.cn(
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.gap(6),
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
            {t(
              'vaults.kicker',
              { count: vaults.length },
              { defaultValue: `${vaults.length} vaults · across environments` },
            )}
          </span>
          <h1
            className={cm.cn(
              cm.fontFamily('headline'),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              'text-text',
              cm.letterSpacing('tight'),
            )}
          >
            {t('vaults.heading', {}, { defaultValue: 'Vaults' })}
          </h1>
          <p className={cm.cn(cm.fontFamily('body'), cm.textSize('sm'), 'text-muted')}>
            {t(
              'vaults.subheading',
              {},
              {
                defaultValue:
                  'Encrypted namespaces for every environment, team, and tenant. Click in to manage values, members, and rotations.',
              },
            )}
          </p>
        </header>

        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gap(3),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(4),
          )}
        >
          {[
            {
              kicker: t('vaults.kpi.totalVaults', {}, { defaultValue: 'Total vaults' }),
              value: vaults.length,
              tone: 'var(--color-secret-active)',
              icon: 'lock',
            },
            {
              kicker: t('vaults.kpi.totalSecrets', {}, { defaultValue: 'Encrypted secrets' }),
              value: totalSecrets.toLocaleString(),
              tone: 'var(--color-violet)',
              icon: 'shield_lock',
            },
            {
              kicker: t('vaults.kpi.expiring', {}, { defaultValue: 'Expiring or expired' }),
              value: expiring,
              tone: 'var(--color-secret-expiring)',
              icon: 'schedule',
            },
            {
              kicker: t('vaults.kpi.revoked', {}, { defaultValue: 'Revoked / compromised' }),
              value: revoked,
              tone: 'var(--color-secret-revoked)',
              icon: 'gpp_bad',
            },
          ].map((kpi) => (
            <article
              key={kpi.kicker}
              className={cm.cn(
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.gap(1),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.bgColor('surface'),
                cm.sp('p', 4),
                cm.transition('transform'),
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.accentCard({ tone: 'custom' }),
              )}
              style={{ ['--mol-accent' as string]: kpi.tone }}
            >
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                <span
                  className={cm.cn(cm.accentCardLabel({ tone: 'custom' }), cm.fontFamily('mono'))}
                >
                  {kpi.kicker}
                </span>
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.h(7),
                    cm.w(7),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.cornerRadius('md'),
                  )}
                  style={{ backgroundColor: `${kpi.tone}1f`, color: kpi.tone }}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                    {kpi.icon}
                  </span>
                </span>
              </div>
              <span
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  'text-text',
                )}
              >
                {kpi.value}
              </span>
            </article>
          ))}
        </div>

        <div
          className={cm.cn(
            cm.display('flex'),
            cm.flexWrap('wrap'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
            cm.gap(3),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('border'),
            cm.sp('pb', 4),
          )}
        >
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexWrap('wrap'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {(['all', 'production', 'staging', 'dev'] as const).map((key) => {
              const label =
                key === 'all'
                  ? t('status.all', {}, { defaultValue: 'All' })
                  : t(
                      `vaults.filter.${key}`,
                      {},
                      { defaultValue: key.charAt(0).toUpperCase() + key.slice(1) },
                    )
              const active = envFilter === key
              return (
                <button
                  type="button"
                  key={key}
                  onClick={() => setEnvFilter(key)}
                  data-mol-id={`vaults-filter-${key}`}
                  className={cm.cn(
                    cm.cornerRadius('default'),
                    cm.borderWidth(),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.transition('colors'),
                    active
                      ? cm.cn(
                          cm.borderColor('primary', undefined, 30),
                          cm.bgColor('primary', 10),
                          cm.textColor('primary'),
                        )
                      : cm.cn(
                          cm.borderColor('border'),
                          'text-muted',
                          cm.when({ on: 'hover' }).borderColor('primary', undefined, 30),
                          'hover:text-text',
                        ),
                  )}
                  aria-pressed={active}
                >
                  {label}
                </button>
              )
            })}
          </div>
        </div>

        {loading ? (
          <div
            className={cm.cn(
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('p', 8),
              cm.textAlign('center'),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              'text-muted',
            )}
            data-mol-id="vaults-loading"
          >
            {t('vaults.loading', {}, { defaultValue: 'Loading vaults…' })}
          </div>
        ) : error ? (
          <div
            data-mol-id="vaults-error"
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
            {error}
          </div>
        ) : visible.length === 0 ? (
          <div
            data-mol-id="vaults-empty"
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.alignItems('center'),
              cm.gap(3),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('p', 10),
              cm.textAlign('center'),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 32 }), 'text-muted')}
            >
              lock_open
            </span>
            <p className={cm.cn(cm.fontFamily('body'), cm.textSize('sm'), 'text-muted')}>
              {query
                ? t(
                    'vaults.emptyForQuery',
                    { query },
                    { defaultValue: `No vaults match "${query}".` },
                  )
                : t(
                    'vaults.empty',
                    {},
                    { defaultValue: 'No vaults yet — create your first encrypted namespace.' },
                  )}
            </p>
            <button
              type="button"
              onClick={() => setShowNew(true)}
              data-mol-id="vaults-empty-create"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.h(8),
                cm.alignItems('center'),
                cm.gap(1),
                cm.cornerRadius('default'),
                cm.bgColor('primary'),
                cm.sp('px', 3),
                cm.fontFamily('headline'),
                cm.textSize({ px: 12 }),
                cm.fontWeight('bold'),
                cm.textColor('on-primary'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).bgColor('primary', 90),
              )}
            >
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
                add
              </span>
              {t('vaults.newVault', {}, { defaultValue: 'New vault' })}
            </button>
          </div>
        ) : (
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(4),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'xl' }).gridColumns(3),
            )}
            data-mol-id="vaults-list"
          >
            {visible.map((vault) => (
              <VaultCard key={vault.id} vault={vault} />
            ))}
          </div>
        )}

        <div
          className={cm.cn(
            cm.sp('mt', 2),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.gap(2),
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('border'),
            cm.bgColor('surface'),
            cm.sp('p', 4),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.when({ from: 'md' }).alignItems('center'),
            cm.when({ from: 'md' }).justifyContent('between'),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <span
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                'text-muted',
              )}
            >
              {t('nav.recentActivity', {}, { defaultValue: 'Recent activity' })}
            </span>
            <p className={cm.cn(cm.fontFamily('body'), cm.textSize('sm'), 'text-text')}>
              {t(
                'vaults.recentActivity.body',
                {},
                {
                  defaultValue:
                    'Every vault read, rotate, and revoke is captured in the audit log.',
                },
              )}
            </p>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            <SecretStatusPill
              tone="active"
              label={t('vaults.recentActivity.healthy', {}, { defaultValue: 'Healthy' })}
            />
            <Link
              to="/audit"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.fontFamily('headline'),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary', 80),
              )}
            >
              {t('vaults.recentActivity.cta', {}, { defaultValue: 'View audit log' })}
              <span
                aria-hidden="true"
                className="material-symbols-outlined"
                style={{ fontSize: '0.875rem' }}
              >
                arrow_forward
              </span>
            </Link>
          </div>
        </div>
      </div>

      {showNew ? (
        <NewVaultModal
          onClose={() => setShowNew(false)}
          onCreated={async () => {
            setShowNew(false)
            await reload()
          }}
        />
      ) : null}
    </SecretsManagerLayout>
  )
}

export default Vaults
