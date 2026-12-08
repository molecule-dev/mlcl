import { type FormEvent, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { SecretsManagerLayout } from '../components/SecretsManagerLayout.js'
import { SecretStatusPill, type SecretStatusTone } from '../components/SecretStatusPill.js'

interface SecretApi {
  id: string
  vault_id?: string | null
  key: string
  name?: string
  path?: string
  value?: string | null
  status?: string
  environment: 'production' | 'staging' | 'development' | 'test'
  rotation_days?: number | null
  last_rotated_at?: string | null
  description?: string | null
  version?: number
}

interface AuditEntryApi {
  id: string
  action: string
  resource: string
  resourceId?: string | null
  timestamp: string
  ip?: string | null
  details?: Record<string, unknown> | null
}

const ACTION_TONE: Record<string, SecretStatusTone> = {
  'secret.rotated': 'active',
  'secret.created': 'inherited',
  'secret.read': 'masked',
  'secret.updated': 'expiring',
  'secret.deleted': 'revoked',
}

export function SecretDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const navigate = useNavigate()

  const [secret, setSecret] = useState<SecretApi | null>(null)
  const [timeline, setTimeline] = useState<AuditEntryApi[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [copied, setCopied] = useState(false)
  const [rotateOpen, setRotateOpen] = useState(false)
  const [newValue, setNewValue] = useState('')
  const [rotateComment, setRotateComment] = useState('')
  const [rotating, setRotating] = useState(false)

  const reload = async () => {
    if (!id) return
    try {
      const [sRes, aRes] = await Promise.all([
        http.get<SecretApi>(`/api/secrets/${id}`),
        http.get<AuditEntryApi[]>(`/api/audit-log?resource=secret&resource_id=${id}&perPage=20`),
      ])
      setSecret((sRes.data as SecretApi) ?? null)
      setTimeline(Array.isArray(aRes.data) ? (aRes.data as AuditEntryApi[]) : [])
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

  const value = secret?.value ?? ''
  const masked = '•'.repeat(24)

  const copy = async () => {
    if (!value) return
    if (await copyTextWithFallback(value)) {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
      // Metadata only — never the secret value in telemetry.
      void track({ name: 'secret.copied', properties: { secret_id: id } })
    }
  }

  const toggleReveal = () => {
    setRevealed((r) => {
      if (!r) void track({ name: 'secret.revealed', properties: { secret_id: id } })
      return !r
    })
  }

  const submitRotation = async (e: FormEvent) => {
    e.preventDefault()
    if (!id || !newValue) return
    setRotating(true)
    try {
      await http.post(`/api/secrets/${id}/rotate`, {
        value: newValue,
        comment: rotateComment || undefined,
      })
      setRotateOpen(false)
      setNewValue('')
      setRotateComment('')
      void track({ name: 'secret.rotated', properties: { secret_id: id } })
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'rotate failed')
    } finally {
      setRotating(false)
    }
  }

  const onDelete = async () => {
    if (!id || !secret) return
    try {
      await http.delete(`/api/secrets/${id}`)
      void track({ name: 'secret.deleted', properties: { secret_id: id } })
      if (secret.vault_id) navigate(`/vaults/${secret.vault_id}`)
      else navigate('/vaults')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'delete failed')
    }
  }

  const envTone = useMemo<SecretStatusTone>(() => {
    if (!secret) return 'masked'
    return secret.environment === 'production' || secret.environment === 'staging'
      ? secret.environment
      : 'dev'
  }, [secret])

  const backTo = secret?.vault_id ? `/vaults/${secret.vault_id}` : '/vaults'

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
          to={backTo}
          data-mol-id="secret-detail-back"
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
          {t('secretDetail.back', {}, { defaultValue: 'Back to vault' })}
        </Link>

        {loading ? (
          <div
            data-mol-id="secret-detail-loading"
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
            {t('secretDetail.loading', {}, { defaultValue: 'Loading secret…' })}
          </div>
        ) : !secret ? (
          <div
            data-mol-id="secret-detail-error"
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
            {error ?? t('secretDetail.notFound', {}, { defaultValue: 'Secret not found' })}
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
                    {t('secretDetail.kicker', {}, { defaultValue: 'Secret' })}
                  </span>
                  <h1
                    data-mol-id="secret-detail-key"
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize('3xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      'text-text',
                    )}
                  >
                    {secret.key}
                  </h1>
                  {secret.description ? (
                    <p className={cm.cn(cm.fontFamily('body'), cm.textSize('sm'), 'text-muted')}>
                      {secret.description}
                    </p>
                  ) : null}
                </div>
                <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                  <SecretStatusPill tone="active" />
                  <SecretStatusPill tone={envTone} />
                  {/* Two-step destructive confirm (arm → "Delete this
                      secret?" → commit, 4s auto-disarm — secret deletion is
                      the shortest-fuse case in the fleet — Escape, aria-live)
                      replacing window.confirm. */}
                  <ConfirmButton
                    label={t('common.delete', {}, { defaultValue: 'Delete' })}
                    confirmLabel={t(
                      'secretDetail.confirmDelete',
                      {},
                      { defaultValue: 'Delete this secret?' },
                    )}
                    onConfirm={onDelete}
                    color="error"
                    disarmSeconds={4}
                    data-mol-id="secret-delete"
                  />
                </div>
              </div>
            </header>

            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gap(5),
                cm.when({ from: 'lg' }).gridTemplate([{ fr: 1.6 }, { fr: 1 }]),
              )}
            >
              <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(5))}>
                <section
                  className={cm.cn(
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('border'),
                    cm.bgColor('surface'),
                    cm.sp('p', 5),
                  )}
                >
                  <header
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                      cm.borderWidth(undefined, 'bottom'),
                      cm.borderColor('border', undefined, 60),
                      cm.sp('pb', 3),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      'text-muted',
                    )}
                  >
                    <span>
                      {t(
                        'secretDetail.value',
                        {},
                        { defaultValue: `Value · v${secret.version ?? 1}` },
                      )}
                    </span>
                    <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
                      <button
                        type="button"
                        onClick={toggleReveal}
                        data-mol-id="secret-value-toggle"
                        className={cm.cn(
                          cm.display('inline-flex'),
                          cm.h(7),
                          cm.alignItems('center'),
                          cm.gap(1),
                          cm.cornerRadius('default'),
                          cm.borderWidth(),
                          cm.borderColor('border'),
                          cm.bgColor('surface'),
                          cm.sp('px', 2),
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 11 }),
                          'text-muted',
                          cm.transition('colors'),
                          cm.when({ on: 'hover' }).borderColor('primary'),
                          cm.when({ on: 'hover' }).textColor('primary'),
                        )}
                      >
                        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
                          {revealed ? 'visibility_off' : 'visibility'}
                        </span>
                        {revealed
                          ? t('secretDetail.hide', {}, { defaultValue: 'Hide' })
                          : t('secretDetail.reveal', {}, { defaultValue: 'Reveal' })}
                      </button>
                      <button
                        disabled={!value}
                        type="button"
                        onClick={copy}
                        data-mol-id="secret-value-copy"
                        className={cm.cn(
                          cm.display('inline-flex'),
                          cm.h(7),
                          cm.alignItems('center'),
                          cm.gap(1),
                          cm.cornerRadius('default'),
                          cm.borderWidth(),
                          cm.borderColor('border'),
                          cm.bgColor('surface'),
                          cm.sp('px', 2),
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 11 }),
                          'text-muted',
                          cm.transition('colors'),
                          cm.when({ on: 'hover' }).borderColor('primary'),
                          cm.when({ on: 'hover' }).textColor('primary'),
                          copied && cm.cn(cm.borderColor('primary'), cm.textColor('primary')),
                        )}
                      >
                        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
                          {copied ? 'check' : 'content_copy'}
                        </span>
                        {copied
                          ? t('common.copied', {}, { defaultValue: 'Copied' })
                          : t('common.copy', {}, { defaultValue: 'Copy' })}
                      </button>
                    </div>
                  </header>
                  <pre
                    data-mol-id="secret-value"
                    className={cm.cn(
                      cm.sp('mt', 3),
                      cm.overflow('auto', 'x'),
                      cm.cornerRadius('md'),
                      cm.borderWidth(),
                      cm.borderColor('border', undefined, 60),
                      cm.bgColor('background'),
                      cm.sp('p', 3),
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                      cm.whiteSpace('pre-wrap'),
                      cm.wordBreak('all'),
                      revealed ? cm.textColor('primary') : 'text-secret-masked',
                    )}
                    style={{ letterSpacing: revealed ? 'normal' : '0.15em' }}
                  >
                    {revealed ? value : masked}
                  </pre>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 3),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 11 }),
                      'text-muted',
                    )}
                  >
                    {t(
                      'secretDetail.holdHint',
                      {},
                      {
                        defaultValue:
                          'Reveals are logged to the audit trail with actor + IP. AES-256 encrypted at rest.',
                      },
                    )}
                  </p>
                </section>

                <section
                  className={cm.cn(
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('border'),
                    cm.bgColor('surface'),
                    cm.sp('p', 5),
                  )}
                >
                  <header
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                      cm.borderWidth(undefined, 'bottom'),
                      cm.borderColor('border', undefined, 60),
                      cm.sp('pb', 3),
                    )}
                  >
                    <h2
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
                    </h2>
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
                      {t('secretDetail.fullAudit', {}, { defaultValue: 'Full audit' })}
                      <span
                        aria-hidden="true"
                        className="material-symbols-outlined"
                        style={{ fontSize: '0.875rem' }}
                      >
                        arrow_forward
                      </span>
                    </Link>
                  </header>
                  {timeline.length === 0 ? (
                    <p
                      className={cm.cn(
                        cm.sp('mt', 4),
                        cm.fontFamily('mono'),
                        cm.textSize('xs'),
                        'text-muted',
                      )}
                    >
                      {t('secretDetail.timelineEmpty', {}, { defaultValue: 'No activity yet.' })}
                    </p>
                  ) : (
                    <ol
                      className={cm.cn(
                        cm.sp('mt', 3),
                        cm.display('flex'),
                        cm.flexDirection('col'),
                        cm.gap(3),
                      )}
                      data-mol-id="secret-timeline"
                    >
                      {timeline.map((event) => (
                        <li
                          key={event.id}
                          className={cm.cn(
                            cm.display('flex'),
                            cm.alignItems('start'),
                            cm.gap(3),
                            cm.cornerRadius('md'),
                            cm.borderWidth(),
                            cm.borderColor('border', undefined, 40),
                            cm.bgColor('background', 40),
                            cm.sp('p', 3),
                          )}
                        >
                          <SecretStatusPill
                            tone={ACTION_TONE[event.action] ?? 'masked'}
                            label={event.action.replace('secret.', '')}
                            compact
                          />
                          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                            <span
                              className={cm.cn(
                                cm.fontFamily('mono'),
                                cm.textSize('xs'),
                                'text-text',
                              )}
                            >
                              {String(
                                (event.details as Record<string, unknown> | null)?.key ??
                                  secret.key,
                              )}
                            </span>
                            <span
                              className={cm.cn(
                                cm.fontFamily('mono'),
                                cm.textSize({ px: 11 }),
                                'text-muted',
                              )}
                            >
                              {new Date(event.timestamp).toLocaleString()} · {event.ip ?? '—'}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              </div>

              <aside className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(5))}>
                <section
                  className={cm.cn(
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('border'),
                    cm.bgColor('surface'),
                    cm.sp('p', 5),
                  )}
                >
                  <header
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      'text-muted',
                    )}
                  >
                    {t('secretDetail.rotationPolicy', {}, { defaultValue: 'Rotation policy' })}
                  </header>
                  <dl
                    className={cm.cn(
                      cm.sp('mt', 4),
                      cm.display('grid'),
                      cm.gridColumns(2),
                      cm.gap(3),
                      cm.textSize('xs'),
                    )}
                  >
                    <div>
                      <dt
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          'text-muted',
                        )}
                      >
                        {t('secretDetail.cadence', {}, { defaultValue: 'Cadence' })}
                      </dt>
                      <dd className={cm.cn(cm.fontFamily('mono'), 'text-text')}>
                        {secret.rotation_days && secret.rotation_days > 0
                          ? `every ${secret.rotation_days}d`
                          : t('secretDetail.manualOnly', {}, { defaultValue: 'manual only' })}
                      </dd>
                    </div>
                    <div>
                      <dt
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          'text-muted',
                        )}
                      >
                        {t('secretDetail.last', {}, { defaultValue: 'Last' })}
                      </dt>
                      <dd className={cm.cn(cm.fontFamily('mono'), 'text-text')}>
                        {secret.last_rotated_at
                          ? new Date(secret.last_rotated_at).toLocaleDateString()
                          : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          'text-muted',
                        )}
                      >
                        {t('secretDetail.version', {}, { defaultValue: 'Version' })}
                      </dt>
                      <dd className={cm.cn(cm.fontFamily('mono'), 'text-text')}>
                        v{secret.version ?? 1}
                      </dd>
                    </div>
                    <div>
                      <dt
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          'text-muted',
                        )}
                      >
                        {t('secretDetail.environment', {}, { defaultValue: 'Env' })}
                      </dt>
                      <dd className={cm.cn(cm.fontFamily('mono'), 'text-text')}>
                        {secret.environment}
                      </dd>
                    </div>
                  </dl>
                  <button
                    type="button"
                    onClick={() => setRotateOpen((v) => !v)}
                    data-mol-id="secret-rotate-toggle"
                    className={cm.cn(
                      cm.sp('mt', 4),
                      cm.display('inline-flex'),
                      cm.h(9),
                      cm.w('full'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.gap(1),
                      cm.cornerRadius('default'),
                      cm.borderWidth(),
                      cm.borderColor('primary', undefined, 30),
                      cm.bgColor('primary', 10),
                      cm.fontFamily('headline'),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textColor('primary'),
                      cm.transition('colors'),
                      cm.when({ on: 'hover' }).borderColor('primary'),
                      cm.when({ on: 'hover' }).bgColor('primary'),
                      cm.when({ on: 'hover' }).textColor('on-primary'),
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                    >
                      autorenew
                    </span>
                    {t(
                      'secretDetail.rotateNow',
                      {},
                      { defaultValue: rotateOpen ? 'Cancel rotation' : 'Rotate now' },
                    )}
                  </button>
                  {rotateOpen ? (
                    <form
                      onSubmit={submitRotation}
                      className={cm.cn(
                        cm.sp('mt', 3),
                        cm.display('flex'),
                        cm.flexDirection('col'),
                        cm.gap(2),
                      )}
                    >
                      <label
                        className={cm.cn(
                          cm.display('flex'),
                          cm.flexDirection('col'),
                          cm.gap(1),
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          'text-muted',
                        )}
                      >
                        {t('secretDetail.newValue', {}, { defaultValue: 'New value' })}
                        <textarea
                          value={newValue}
                          onChange={(e) => setNewValue(e.target.value)}
                          rows={3}
                          required
                          data-mol-id="secret-rotate-value"
                          className={cm.cn(
                            cm.w('full'),
                            cm.cornerRadius('md'),
                            cm.borderWidth(),
                            cm.borderColor('border'),
                            cm.bgColor('background'),
                            cm.sp('px', 3),
                            cm.sp('py', 2),
                            cm.fontFamily('mono'),
                            cm.textSize('xs'),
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
                          cm.textSize({ px: 10 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          'text-muted',
                        )}
                      >
                        {t(
                          'secretDetail.rotateComment',
                          {},
                          { defaultValue: 'Comment (optional)' },
                        )}
                        <input
                          type="text"
                          value={rotateComment}
                          onChange={(e) => setRotateComment(e.target.value)}
                          maxLength={500}
                          data-mol-id="secret-rotate-comment"
                          className={cm.cn(
                            cm.h(9),
                            cm.w('full'),
                            cm.cornerRadius('md'),
                            cm.borderWidth(),
                            cm.borderColor('border'),
                            cm.bgColor('background'),
                            cm.sp('px', 3),
                            cm.fontFamily('mono'),
                            cm.textSize('xs'),
                            'text-text',
                            cm.when({ on: 'focus' }).borderColor('primary'),
                            cm.when({ on: 'focus' }).outline('none'),
                            cm.when({ on: 'focus' }).ring(1),
                            cm.when({ on: 'focus' }).ringColor('primary'),
                          )}
                        />
                      </label>
                      <button
                        type="submit"
                        disabled={rotating || !id || !newValue}
                        data-mol-id="secret-rotate-submit"
                        className={cm.cn(
                          cm.display('inline-flex'),
                          cm.h(8),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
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
                        {rotating
                          ? t('common.rotating', {}, { defaultValue: 'Rotating…' })
                          : t(
                              'secretDetail.confirmRotate',
                              {},
                              { defaultValue: 'Confirm rotation' },
                            )}
                      </button>
                    </form>
                  ) : null}
                </section>
              </aside>
            </div>
          </>
        )}
      </div>
    </SecretsManagerLayout>
  )
}

export default SecretDetail
