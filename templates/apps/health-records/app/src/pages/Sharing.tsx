import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PermissionBadge, type PermissionVariant } from '../components/PermissionBadge.js'
import { unwrapList } from '../lib/unwrap.js'

interface ShareGrantRaw {
  id: string
  recipient_name?: string | null
  recipient_email: string
  organization?: string | null
  role?: string
  scope?: string | string[] | null
  starts_at?: string | null
  granted_at?: string | null
  created_at?: string | null
  expires_at?: string | null
  revoked_at?: string | null
}

interface ShareGrant {
  id: string
  recipient_name: string
  recipient_email: string
  organization?: string
  variant: PermissionVariant
  scope: ReadonlyArray<string>
  granted_at: string
  expires_at?: string | null
  revoked_at?: string | null
}

const ROLE_TO_VARIANT: Record<string, PermissionVariant> = {
  provider: 'provider',
  caregiver: 'caregiver',
  viewer: 'readonly',
}

function parseScope(raw: ShareGrantRaw['scope']): string[] {
  if (!raw) return []
  if (Array.isArray(raw)) return raw
  try {
    const p = JSON.parse(raw)
    return Array.isArray(p) ? p : []
  } catch (_error) {
    // invalid JSON scope falls back to empty array — safe to ignore
    return []
  }
}

function normalizeGrant(r: ShareGrantRaw): ShareGrant {
  const scopes = parseScope(r.scope).map((s) => s.charAt(0).toUpperCase() + s.slice(1))
  return {
    id: r.id,
    recipient_name: r.recipient_name ?? r.recipient_email,
    recipient_email: r.recipient_email,
    organization: r.organization ?? undefined,
    variant: ROLE_TO_VARIANT[r.role ?? 'viewer'] ?? 'readonly',
    scope: scopes,
    granted_at: r.starts_at ?? r.created_at ?? r.granted_at ?? new Date().toISOString(),
    expires_at: r.expires_at,
    revoked_at: r.revoked_at,
  }
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function Sharing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [shares, setShares] = useState<ShareGrant[]>([])
  const [received, setReceived] = useState<
    Array<{ id: string; role?: string; scope: string[]; owner_name?: string }>
  >([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [revokingId, setRevokingId] = useState<string | null>(null)
  // Two-step inline confirm for the destructive revoke: the first click arms
  // the button, the second commits; navigating away or re-clicking elsewhere
  // disarms. Auto-disarms after 5s so a stray tap never leaves a live fuse.
  const [confirmingId, setConfirmingId] = useState<string | null>(null)

  const fetchShares = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await http.get('/api/sharing?patient_id=me')
      const list = unwrapList<ShareGrantRaw>(res)
      setShares(list.map(normalizeGrant).filter((g) => !g.revoked_at))
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('sharing.loadError', {}, { defaultValue: 'Failed to load sharing list.' }),
      )
    } finally {
      setLoading(false)
    }
  }

  // The recipient side: grants OTHER patients have shared with (and been accepted
  // by) this user — populated once they accept an invitation at /sharing/accept.
  const fetchReceived = async () => {
    try {
      const res = await http.get('/api/sharing/received')
      setReceived(
        unwrapList<{ id: string; role?: string; scope?: string[]; owner_name?: string }>(res).map(
          (g) => ({ ...g, scope: Array.isArray(g.scope) ? g.scope : [] }),
        ),
      )
    } catch (_error) {
      // Best-effort — the owner-side list is the primary content of this page.
    }
  }

  useEffect(() => {
    fetchShares()
    fetchReceived()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleRevoke = async (id: string) => {
    if (revokingId) return
    // First click: arm. Second click (same grant, armed): commit.
    if (confirmingId !== id) {
      setConfirmingId(id)
      return
    }
    setRevokingId(id)
    setConfirmingId(null)
    setError(null)
    try {
      await http.post(`/api/sharing/${id}/revoke`, {})
      track({ name: 'sharing.revoked', properties: { grant_id: id } })
      await fetchShares()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('sharing.revokeError', {}, { defaultValue: 'Could not revoke access.' }),
      )
    } finally {
      setRevokingId(null)
    }
  }

  useEffect(() => {
    if (!confirmingId) return
    const timer = window.setTimeout(() => setConfirmingId(null), 5000)
    return () => window.clearTimeout(timer)
  }, [confirmingId])

  return (
    <div className={cm.cn(cm.maxW('5xl'), cm.mxAuto, cm.sp('p', 8))} data-mol-id="page-sharing">
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
          cm.sp('mb', 6),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
              cm.sp('mb', 1),
            )}
          >
            {t('sharing.eyebrow', {}, { defaultValue: 'Access control' })}
          </p>
          <h1
            className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {t('sharing.title', {}, { defaultValue: 'Sharing & access' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 2),
              cm.textColor('on-surface-variant'),
              cm.maxW('2xl'),
            )}
          >
            {t(
              'sharing.subtitle',
              {},
              {
                defaultValue:
                  'Control exactly who can view which slices of your record. Revoke access anytime — keys roll forward, never backward.',
              },
            )}
          </p>
        </div>
        <Link
          to="/sharing/new"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.cornerRadius('xl'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>person_add</span>
          {t('sharing.invite', {}, { defaultValue: 'Invite someone' })}
        </Link>
      </div>

      {error && (
        <p
          className={cm.cn(
            cm.sp('mb', 4),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontWeight('bold'),
          )}
        >
          {error}
        </p>
      )}

      {received.length > 0 && (
        <section className={cm.cn(cm.sp('mb', 8))} data-mol-id="shared-with-me">
          <h2
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
              cm.sp('mb', 3),
            )}
          >
            {t('sharing.received.title', {}, { defaultValue: 'Shared with me' })}
          </h2>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            {received.map((g) => (
              <article
                key={g.id}
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                )}
                data-mol-id={`received-${g.id}`}
              >
                <p className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'))}>
                  {g.owner_name ??
                    t('sharing.received.aPatient', {}, { defaultValue: 'A patient' })}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mt', 1),
                  )}
                >
                  {t(
                    'sharing.received.body',
                    { role: g.role ?? 'viewer', scope: g.scope.join(', ') },
                    { defaultValue: 'Shared their {{scope}} with you ({{role}} access).' },
                  )}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textMuted)}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : shares.length === 0 ? (
        <div className={cm.cn(cm.sp('py', 16), cm.textCenter)}>
          <span className={cm.cn(cm.textSize('3xl'), cm.iconGlyphFont, cm.textColor('outline'))}>
            shield_person
          </span>
          <p className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'), cm.sp('mt', 4))}>
            {t('sharing.empty.title', {}, { defaultValue: 'No one has access yet.' })}
          </p>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 1))}
          >
            {t(
              'sharing.empty.body',
              {},
              {
                defaultValue:
                  'Invite a provider, caregiver, or family member to view selected records.',
              },
            )}
          </p>
        </div>
      ) : (
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
          {shares.map((s) => (
            <article
              key={s.id}
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.when({ on: 'hover' }).shadow('md'),
                cm.transition('all'),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'start', justify: 'between', wrap: 'wrap', gap: 'md' }),
                )}
              >
                <div className={cm.cn(cm.flex({ gap: 'md', align: 'start' }))}>
                  <div
                    className={cm.cn(
                      cm.shrink0,
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(12),
                      cm.h(12),
                      cm.roundedFull,
                      cm.bgColor('primary-container'),
                      cm.textColor('on-primary-container'),
                    )}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined">person</span>
                  </div>
                  <div>
                    <p className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'))}>
                      {s.recipient_name}
                    </p>
                    <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      {s.recipient_email}
                    </p>
                    {s.organization && (
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.sp('mt', 1),
                          cm.textColor('on-surface-variant'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                          cm.fontWeight('bold'),
                        )}
                      >
                        {s.organization}
                      </p>
                    )}
                  </div>
                </div>
                <PermissionBadge variant={s.variant} />
              </div>

              <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'xs' }), cm.sp('mt', 4))}>
                {s.scope.map((scope) => (
                  <span
                    key={scope}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface-container-low'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {scope}
                  </span>
                ))}
              </div>

              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' }),
                  cm.sp('mt', 4),
                  cm.sp('pt', 4),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('outline-variant', undefined, 20),
                )}
              >
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {s.expires_at
                    ? t(
                        'sharing.grantedExpires',
                        { granted: fmtDate(s.granted_at), expires: fmtDate(s.expires_at) },
                        { defaultValue: 'Granted {{granted}} · Expires {{expires}}' },
                      )
                    : t(
                        'sharing.granted',
                        { granted: fmtDate(s.granted_at) },
                        { defaultValue: 'Granted {{granted}} · No expiration' },
                      )}
                </p>
                <button
                  type="button"
                  onClick={() => handleRevoke(s.id)}
                  disabled={revokingId === s.id || !!revokingId}
                  data-mol-id={`revoke-${s.id}`}
                  aria-label={
                    confirmingId === s.id
                      ? t(
                          'sharing.confirmRevokeAria',
                          { name: s.recipient_name },
                          {
                            defaultValue: 'Confirm revoking access for {{name}}',
                          },
                        )
                      : undefined
                  }
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.when({ on: 'disabled' }).opacity(50),
                    confirmingId === s.id
                      ? cm.cn(
                          cm.textColor('on-error'),
                          cm.bgColor('error-container'),
                          cm.cornerRadius('full'),
                          cm.sp('px', 4),
                          cm.sp('py', 2),
                        )
                      : cm.textColor('error'),
                  )}
                >
                  {revokingId === s.id
                    ? t('sharing.revoking', {}, { defaultValue: 'Revoking…' })
                    : confirmingId === s.id
                      ? t('sharing.confirmRevoke', {}, { defaultValue: 'Tap again to revoke' })
                      : t('sharing.revoke', {}, { defaultValue: 'Revoke access' })}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Link to external EHR — promo card steering patients into the real
          provider-share flow (EHR connections start as a provider grant). */}
      <section className={cm.sp('mt', 8)} data-mol-id="ehr-integration">
        <div
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('inverse-surface'),
            'text-on-inverse-surface',
            cm.shadow('md'),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('right', -4),
              cm.offset('top', -4),
              cm.textSize({ px: 120 }),
              cm.opacity(10),
            )}
          >
            hub
          </span>
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.iconGlyphFont,
              cm.sp('mb', 3),
              cm.display('block'),
              cm.textSize('2xl'),
              cm.textColor('primary'),
            )}
          >
            account_tree
          </span>
          <h3 className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.sp('mb', 1))}>
            {t('sharing.ehr.title', {}, { defaultValue: 'Link to external EHR' })}
          </h3>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              'text-on-inverse-surface/80',
              cm.sp('mb', 4),
              cm.maxW('md'),
            )}
          >
            {t(
              'sharing.ehr.body',
              {},
              {
                defaultValue:
                  'Connect Meridian to Epic, Cerner, or AthenaHealth networks securely — start by granting your provider organization access.',
              },
            )}
          </p>
          <Link
            to="/sharing/new"
            data-mol-id="ehr-integration-cta"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('sharing.ehr.cta', {}, { defaultValue: 'Setup Integration' })}
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>
              chevron_right
            </span>
          </Link>
        </div>
      </section>
    </div>
  )
}
