import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { NewSecretModal } from '../components/NewSecretModal.js'
import { SecretRow, type SecretRowData } from '../components/SecretRow.js'
import { SecretsManagerLayout } from '../components/SecretsManagerLayout.js'
import { SecretStatusPill, type SecretStatusTone } from '../components/SecretStatusPill.js'

interface VaultApi {
  id: string
  name: string
  slug?: string | null
  description?: string | null
  environment: 'production' | 'staging' | 'development' | 'test'
  members_count?: number | null
  secrets_count?: number | null
  next_rotation?: string | null
  updated_at?: string | null
}

interface SecretApi {
  id: string
  key: string
  name?: string
  path?: string
  value?: string | null
  has_value?: boolean
  status?: SecretStatusTone | string
  environment: 'production' | 'staging' | 'development' | 'test'
  rotation_days?: number | null
  last_rotated_at?: string | null
}

const toEnvTone = (env: VaultApi['environment']): 'production' | 'staging' | 'dev' => {
  if (env === 'production' || env === 'staging') return env
  return 'dev'
}

const STATUS_TONES: ReadonlyArray<SecretStatusTone> = [
  'active',
  'expiring',
  'expired',
  'revoked',
  'inherited',
]
const toStatusTone = (s: SecretApi['status']): SecretStatusTone =>
  (STATUS_TONES.includes(s as SecretStatusTone) ? s : 'active') as SecretStatusTone

const shapeRow = (s: SecretApi, vaultPath: string): SecretRowData => ({
  id: s.id,
  key: s.key,
  path: s.path ?? vaultPath,
  value: typeof s.value === 'string' ? s.value : null,
  status: toStatusTone(s.status),
  lastRotated: s.last_rotated_at ? new Date(s.last_rotated_at).toLocaleDateString() : '—',
})

type Filter = 'all' | 'expiring' | 'revoked' | 'inherited'

export function VaultDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const navigate = useNavigate()

  const [vault, setVault] = useState<VaultApi | null>(null)
  const [secrets, setSecrets] = useState<SecretRowData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [showNew, setShowNew] = useState(false)

  const reload = async () => {
    if (!id) return
    try {
      const [vRes, sRes] = await Promise.all([
        http.get<VaultApi>(`/api/vaults/${id}`),
        http.get<SecretApi[]>(`/api/secrets?vault_id=${id}`),
      ])
      const v = (vRes.data as VaultApi) ?? null
      const arr = Array.isArray(sRes.data) ? (sRes.data as SecretApi[]) : []
      setVault(v)
      setSecrets(arr.map((row) => shapeRow(row, v?.slug ?? v?.name ?? '')))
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
  }, [http, id])

  const filtered = useMemo(() => {
    if (filter === 'all') return secrets
    return secrets.filter((s) => s.status === filter)
  }, [secrets, filter])

  const counts = useMemo(
    () => ({
      all: secrets.length,
      active: secrets.filter((s) => s.status === 'active').length,
      expiring: secrets.filter((s) => s.status === 'expiring' || s.status === 'expired').length,
      revoked: secrets.filter((s) => s.status === 'revoked').length,
      inherited: secrets.filter((s) => s.status === 'inherited').length,
    }),
    [secrets],
  )

  const onDeleteVault = async () => {
    if (!id || !vault) return
    try {
      await http.delete(`/api/vaults/${id}`)
      void track({ name: 'vault.deleted', properties: { vault_id: id } })
      navigate('/vaults')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'delete failed')
    }
  }

  return (
    <SecretsManagerLayout>
      <div
        className={cm.cn(
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.gap(5),
          cm.sp('p', 6),
          cm.sp('pb', 12),
          cm.when({ from: 'md' }).sp('p', 8),
        )}
      >
        <Link
          to="/vaults"
          data-mol-id="vault-detail-back"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1),
            cm.fontFamily('mono'),
            cm.textSize({ px: 11 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            'text-muted',
            cm.transition('colors'),
            cm.when({ on: 'hover' }).textColor('primary'),
          )}
        >
          <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
            arrow_back
          </span>
          {t('vaultDetail.back', {}, { defaultValue: 'All vaults' })}
        </Link>

        {loading ? (
          <div
            data-mol-id="vault-detail-loading"
            className={cm.cn(
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('p', 6),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              'text-muted',
            )}
          >
            {t('vaultDetail.loading', {}, { defaultValue: 'Loading vault…' })}
          </div>
        ) : error || !vault ? (
          <div
            data-mol-id="vault-detail-error"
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
            {error ?? t('vaultDetail.notFound', {}, { defaultValue: 'Vault not found' })}
          </div>
        ) : (
          <>
            <header
              className={cm.cn(
                cm.position('relative'),
                cm.overflow('hidden'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.bgColor('surface'),
                cm.sp('p', 6),
              )}
            >
              <span
                aria-hidden="true"
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0, 'x'),
                  cm.offset('top', 0),
                  cm.h(1),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('primary'),
                  cm.gradientVia('secondary'),
                  cm.gradientTo('primary'),
                  cm.opacity(70),
                )}
              />
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(3),
                  cm.when({ from: 'md' }).flexDirection('row'),
                  cm.when({ from: 'md' }).alignItems('start'),
                  cm.when({ from: 'md' }).justifyContent('between'),
                )}
              >
                <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      'text-muted',
                    )}
                  >
                    {t('vaultDetail.kicker', {}, { defaultValue: 'Vault' })}
                  </span>
                  <h1
                    data-mol-id="vault-detail-name"
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize('3xl'),
                      cm.fontWeight('extrabold'),
                      'text-text',
                      cm.letterSpacing('tight'),
                    )}
                  >
                    {vault.name}
                  </h1>
                  <p className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'), 'text-muted')}>
                    {vault.slug ?? vault.name} · {counts.all} secrets · environment:{' '}
                    {vault.environment}
                  </p>
                  {vault.description ? (
                    <p
                      className={cm.cn(
                        cm.sp('mt', 1),
                        cm.fontFamily('body'),
                        cm.textSize('sm'),
                        'text-muted',
                      )}
                    >
                      {vault.description}
                    </p>
                  ) : null}
                </div>
                <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                  <SecretStatusPill tone={toEnvTone(vault.environment)} />
                  <button
                    type="button"
                    onClick={() => setShowNew(true)}
                    data-mol-id="vault-add-secret"
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.h(9),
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
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                    >
                      add
                    </span>
                    {t('vaultDetail.addSecret', {}, { defaultValue: 'Add secret' })}
                  </button>
                  {/* Two-step destructive confirm (arm → "Delete this vault
                      and all its secrets?" → commit, 5s auto-disarm, Escape,
                      aria-live) replacing window.confirm. */}
                  <ConfirmButton
                    label={t('vaultDetail.delete', {}, { defaultValue: 'Delete vault' })}
                    confirmLabel={t(
                      'vaultDetail.confirmDelete',
                      {},
                      { defaultValue: 'Delete this vault and all its secrets?' },
                    )}
                    onConfirm={onDeleteVault}
                    color="error"
                    disarmSeconds={5}
                    data-mol-id="vault-delete"
                  />
                </div>
              </div>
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
                  kicker: t('vaultDetail.kpi.secrets', {}, { defaultValue: 'Secrets' }),
                  value: counts.all,
                  tone: 'var(--color-secret-active)',
                  icon: 'shield_lock',
                },
                {
                  kicker: t('status.active', {}, { defaultValue: 'Active' }),
                  value: counts.active,
                  tone: 'var(--color-secret-active)',
                  icon: 'verified',
                },
                {
                  kicker: t('vaultDetail.kpi.expiring', {}, { defaultValue: 'Expiring' }),
                  value: counts.expiring,
                  tone: 'var(--color-secret-expiring)',
                  icon: 'schedule',
                },
                {
                  kicker: t('vaultDetail.kpi.revoked', {}, { defaultValue: 'Revoked' }),
                  value: counts.revoked,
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
                      className={cm.cn(
                        cm.accentCardLabel({ tone: 'custom' }),
                        cm.fontFamily('mono'),
                      )}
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
                cm.gap(2),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {(['all', 'expiring', 'revoked', 'inherited'] as const).map((key) => {
                const label = t(
                  `vaultDetail.filter.${key}`,
                  {},
                  {
                    defaultValue: `${key.charAt(0).toUpperCase() + key.slice(1)} ${counts[key as keyof typeof counts] ?? 0}`,
                  },
                )
                const active = filter === key
                return (
                  <button
                    type="button"
                    key={key}
                    onClick={() => setFilter(key)}
                    data-mol-id={`vault-detail-filter-${key}`}
                    aria-pressed={active}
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
                  >
                    {label}
                  </button>
                )
              })}
            </div>

            <section
              className={cm.cn(
                cm.overflow('hidden'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.bgColor('surface'),
              )}
            >
              <header
                className={cm.cn(
                  cm.display('flex'),
                  cm.h(9),
                  cm.alignItems('center'),
                  cm.gap(3),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('border'),
                  cm.bgColor('surface-secondary'),
                  cm.sp('px', 4),
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  'text-muted',
                )}
              >
                <span className={cm.cn(cm.w(2))} />
                <span className={cm.cn(cm.flexFactor(1))}>
                  {t('vaultDetail.col.key', {}, { defaultValue: 'Key' })}
                </span>
                <span
                  className={cm.cn(cm.w(44), cm.textAlign('right'), cm.when({ from: 'md' }).w(64))}
                >
                  {t('vaultDetail.col.value', {}, { defaultValue: 'Value' })}
                </span>
                <span className={cm.cn(cm.w(20), cm.textAlign('right'))}>
                  {t('nav.status', {}, { defaultValue: 'Status' })}
                </span>
                <span
                  className={cm.cn(
                    cm.display('hidden'),
                    cm.w(28),
                    cm.textAlign('right'),
                    cm.when({ from: 'md' }).display('inline'),
                  )}
                >
                  {t('vaultDetail.col.rotated', {}, { defaultValue: 'Rotated' })}
                </span>
              </header>
              {filtered.length === 0 ? (
                <div
                  data-mol-id="vault-secrets-empty"
                  className={cm.cn(
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('px', 4),
                    cm.sp('py', 10),
                    cm.textAlign('center'),
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 28 }), 'text-muted')}
                  >
                    key
                  </span>
                  <p className={cm.cn(cm.fontFamily('body'), cm.textSize('sm'), 'text-muted')}>
                    {t(
                      'vaultDetail.emptySecrets',
                      {},
                      { defaultValue: 'No secrets in this vault yet.' },
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowNew(true)}
                    data-mol-id="vault-secrets-empty-add"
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
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                    >
                      add
                    </span>
                    {t('vaultDetail.addSecret', {}, { defaultValue: 'Add secret' })}
                  </button>
                </div>
              ) : (
                <div
                  className={cm.cn(cm.divider('y'), cm.dividerColor('border', 60))}
                  data-mol-id="vault-secrets-list"
                >
                  {filtered.map((secret) => (
                    <SecretRow
                      key={secret.id}
                      secret={secret}
                      onOpen={() => navigate(`/secrets/${secret.id}`)}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {showNew && id ? (
        <NewSecretModal
          vaultId={id}
          defaultEnvironment={vault?.environment ?? 'production'}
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

export default VaultDetail
