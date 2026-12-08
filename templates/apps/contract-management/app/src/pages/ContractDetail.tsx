import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type ContractStatus, ContractStatusPill } from '../components/ContractStatusPill.js'
import { SafeHtml } from '../components/SafeHtml.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface Signer {
  id?: string
  name: string
  email: string
  status: 'pending' | 'viewed' | 'signed' | 'declined'
  signed_at?: string | null
  ip?: string
}

interface AuditEvent {
  id: string
  occurred_at: string
  actor: string
  action: string
}

interface ContractDoc {
  id: string
  number: string
  title: string
  counterparty: string
  type: string
  status: ContractStatus
  amount_cents: number | null
  effective_at: string | null
  expires_at: string | null
  body_html: string
  signers: Signer[]
  audit_log: AuditEvent[]
}

const SIGNER_TONE: Record<Signer['status'], string> = {
  get pending() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get viewed() {
    return getClassMap().cn(getClassMap().bgColor('info', 15), getClassMap().textColor('info'))
  },
  get signed() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 15),
      getClassMap().textColor('success'),
    )
  },
  get declined() {
    return getClassMap().cn(getClassMap().bgColor('error', 15), getClassMap().textColor('error'))
  },
}

const SIGNER_DOT: Record<Signer['status'], string> = {
  get pending() {
    return getClassMap().bgColor('outline')
  },
  get viewed() {
    return getClassMap().bgColor('info')
  },
  get signed() {
    return getClassMap().bgColor('success')
  },
  get declined() {
    return getClassMap().bgColor('error')
  },
}

const SIGNER_LABEL: Record<Signer['status'], string> = {
  pending: 'Pending',
  viewed: 'Viewed',
  signed: 'Signed',
  declined: 'Declined',
}

const AUDIT_DOT_COLOR = (action: string): string => {
  const cm = getClassMap()
  const a = action.toLowerCase()
  if (a.includes('signed')) return cm.bgColor('success')
  if (a.includes('viewed')) return cm.bgColor('info')
  if (a.includes('sent')) return cm.bgColor('warning')
  if (a.includes('voided') || a.includes('declined')) return cm.bgColor('error')
  if (a.includes('expired')) return cm.bgColor('error')
  return cm.bgColor('primary')
}

function fmtUsd(cents: number | null): string {
  if (cents == null) return '—'
  return `$${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
}

function fmtDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function ContractDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [contract, setContract] = useState<ContractDoc | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'send' | 'sign' | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    http
      .get(`/api/contracts/${id}`)
      .then((res) => {
        if (!cancelled) setContract(unwrapSingle<ContractDoc>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('contractDetail.loadError', {}, { defaultValue: 'Failed to load contract.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  async function reload() {
    if (!id) return
    const fresh = await http.get(`/api/contracts/${id}`)
    setContract(unwrapSingle<ContractDoc>(fresh))
  }

  async function handleSend() {
    if (!id || busy) return
    setActionError(null)
    setBusy('send')
    try {
      await http.post(`/api/contracts/${id}/send`, {})
      void track({ name: 'contract.sent', properties: { contractId: id } })
      await reload()
    } catch (err) {
      logError('contractDetail.send', err)
      setActionError(
        t('contractDetail.sendError', {}, { defaultValue: 'Failed to send for signature.' }),
      )
    } finally {
      setBusy(null)
    }
  }

  async function handleSign() {
    if (!id || busy) return
    setActionError(null)
    setBusy('sign')
    try {
      await http.post(`/api/contracts/${id}/sign`, {})
      void track({ name: 'contract.signed', properties: { contractId: id } })
      await reload()
    } catch (err) {
      logError('contractDetail.sign', err)
      setActionError(
        t('contractDetail.signError', {}, { defaultValue: 'Failed to sign contract.' }),
      )
    } finally {
      setBusy(null)
    }
  }

  function handleDownload() {
    window.print()
  }

  if (loading)
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
        {t('contractDetail.loading', {}, { defaultValue: 'Loading\u2026' })}
      </div>
    )
  if (error || !contract)
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('error'))}>
        {error ?? t('contractDetail.notFound', {}, { defaultValue: 'Contract not found.' })}
      </div>
    )

  const signedCount = contract.signers.filter((s) => s.status === 'signed').length
  const totalSigners = contract.signers.length

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(6, 'vertical'))}>
      <div
        className={cm.cn(cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' }))}
      >
        <Link
          to="/contracts"
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          ← {t('contractDetail.back', {}, { defaultValue: 'All contracts' })}
        </Link>
        <div className={cm.flex({ gap: 'sm' })}>
          <button
            type="button"
            id="download-pdf"
            onClick={handleDownload}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
            )}
          >
            {t('contractDetail.downloadCta', {}, { defaultValue: 'Download PDF' })}
          </button>
          {contract.status === 'draft' ? (
            <button
              type="button"
              id="send-for-signature"
              onClick={handleSend}
              disabled={busy !== null || !id}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.fontWeight('extrabold'),
                cm.textSize('sm'),
                cm.cornerRadius('full'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.shadow('md'),
                cm.transition('transform'),
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {busy === 'send'
                ? t('contractDetail.sending', {}, { defaultValue: 'Sending\u2026' })
                : t('contractDetail.sendCta', {}, { defaultValue: 'Send for signature' })}
            </button>
          ) : null}
          {contract.status === 'pending' ? (
            <button
              type="button"
              id="sign-now"
              onClick={handleSign}
              disabled={busy !== null || !id}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.fontWeight('extrabold'),
                cm.textSize('sm'),
                cm.cornerRadius('full'),
                cm.bgColor({ var: '--color-status-pending' }),
                cm.textColor('sidebar-bg'),
                cm.shadow('md'),
                cm.transition('transform'),
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {busy === 'sign'
                ? t('contractDetail.signing', {}, { defaultValue: 'Signing\u2026' })
                : t('contractDetail.signCta', {}, { defaultValue: 'Sign now' })}
            </button>
          ) : null}
        </div>
      </div>

      {actionError ? (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.cornerRadius('md'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
          )}
        >
          {actionError}
        </div>
      ) : null}

      <header
        className={cm.cn(
          cm.sp('p', 8),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.gradientDirection('br'),
          cm.gradientFrom('sidebar-bg'),
          cm.gradientVia({ var: '--mol-color-primary-dark' }),
          cm.gradientTo({ var: '--mol-color-primary' }),
          cm.textColor('white'),
          cm.shadow('xl'),
        )}
      >
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.pointerEvents('none'),
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('top', -24),
            cm.h(72),
            cm.w(72),
            cm.cornerRadius('full'),
            cm.bgColor({ var: '--color-status-pending' }, 20),
            cm.blur('3xl'),
          )}
        />
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.pointerEvents('none'),
            cm.position('absolute'),
            cm.offset('left', -16),
            cm.offset('bottom', -24),
            cm.h(72),
            cm.w(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 5),
            cm.blur('3xl'),
          )}
        />
        <div
          className={cm.cn(
            cm.flex({ align: 'start', justify: 'between', gap: 'md' }),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          <div className={cm.minW(0)}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('extrabold'),
                cm.fontFamily('mono'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--color-status-pending' }),
              )}
            >
              {contract.number} · {contract.type.toUpperCase()}
            </p>
            <h1
              className={cm.cn(
                cm.sp('mt', 2),
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {contract.title}
            </h1>
            <p className={cm.cn(cm.sp('mt', 2), cm.textSize('sm'), cm.textColor('white', 70))}>
              {t(
                'contractDetail.with',
                { name: contract.counterparty },
                { defaultValue: 'with {{name}}' },
              )}
            </p>
          </div>
          <ContractStatusPill status={contract.status} size="md" />
        </div>

        <dl
          className={cm.cn(
            cm.sp('mt', 8),
            cm.grid({ cols: 4, gap: 'md' }),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          <HeroMeta
            label={t('contractDetail.amount', {}, { defaultValue: 'Value' })}
            value={fmtUsd(contract.amount_cents)}
          />
          <HeroMeta
            label={t('contractDetail.effective', {}, { defaultValue: 'Effective' })}
            value={fmtDate(contract.effective_at)}
          />
          <HeroMeta
            label={t('contractDetail.expires', {}, { defaultValue: 'Expires' })}
            value={fmtDate(contract.expires_at)}
          />
          <HeroMeta
            label={t('contractDetail.signaturesLabel', {}, { defaultValue: 'Signatures' })}
            value={`${signedCount} / ${totalSigners}`}
          />
        </dl>
      </header>

      <div className={cm.cn(cm.grid({ cols: 12, gap: 'md' }))}>
        <article
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(8),
            cm.sp('p', 10),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.ring(1),
            cm.ringColor('outline-variant'),
            cm.shadow('sm'),
          )}
        >
          <SafeHtml
            html={contract.body_html}
            className={cm.cn(
              cm.appStyle('prose'),
              cm.appStyle('prose-sm'),
              cm.maxW('none'),
              cm.textColor('on-surface'),
            )}
            style={{ fontFamily: 'var(--mol-font-serif, "Source Serif 4", Georgia, serif)' }}
          />
        </article>

        <aside
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(4),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.ring(1),
              cm.ringColor('outline-variant'),
              cm.shadow('sm'),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('extrabold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('contractDetail.signersHeading', {}, { defaultValue: 'Signers' })}
            </h2>
            <ul className={cm.cn(cm.sp('mt', 4), cm.spaceBetween(4, 'vertical'))}>
              {contract.signers.length === 0 ? (
                <li className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t('contractDetail.noSigners', {}, { defaultValue: 'No signers yet.' })}
                </li>
              ) : (
                contract.signers.map((s) => (
                  <li
                    key={s.id ?? s.email}
                    className={cm.flex({ align: 'start', justify: 'between', gap: 'sm' })}
                  >
                    <div className={cm.minW(0)}>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textColor({ var: '--mol-color-primary' }),
                        )}
                      >
                        {s.name}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {s.email}
                      </p>
                      {s.signed_at ? (
                        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                          {t(
                            'contractDetail.signedAt',
                            { when: fmtDateTime(s.signed_at) },
                            { defaultValue: 'Signed {{when}}' },
                          )}
                        </p>
                      ) : null}
                    </div>
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.textSize('xs'),
                        cm.fontWeight('extrabold'),
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(1),
                        cm.cornerRadius('full'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.sp('py', 0.5),
                        SIGNER_TONE[s.status],
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cm.cn(
                          cm.display('inline-block'),
                          cm.h(1.5),
                          cm.w(1.5),
                          cm.cornerRadius('full'),
                          SIGNER_DOT[s.status],
                        )}
                      />
                      {t(
                        `contractDetail.signerStatus.${s.status}`,
                        {},
                        { defaultValue: SIGNER_LABEL[s.status] },
                      )}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </section>

          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.ring(1),
              cm.ringColor('outline-variant'),
              cm.shadow('sm'),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('extrabold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('contractDetail.auditHeading', {}, { defaultValue: 'Audit log' })}
            </h2>
            {contract.audit_log.length === 0 ? (
              <p
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('contractDetail.noAudit', {}, { defaultValue: 'No events recorded.' })}
              </p>
            ) : (
              <ol
                className={cm.cn(
                  cm.sp('mt', 5),
                  cm.position('relative'),
                  cm.spaceBetween(5, 'vertical'),
                  cm.borderWidth(2, 'left'),
                  cm.borderColor('outline-variant'),
                  cm.sp('pl', 5),
                )}
              >
                {contract.audit_log.map((ev) => (
                  <li key={ev.id} className={cm.position('relative')}>
                    <span
                      aria-hidden="true"
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('left', { px: -27 }),
                        cm.offset('top', 1),
                        cm.display('inline-block'),
                        cm.h(3),
                        cm.w(3),
                        cm.cornerRadius('full'),
                        cm.ring(4),
                        cm.ringColor('surface-container-lowest'),
                        AUDIT_DOT_COLOR(ev.action),
                      )}
                    />
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontFamily('mono'),
                        cm.tabularNumbers,
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {fmtDateTime(ev.occurred_at)}
                    </p>
                    <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 0.5))}>
                      <span className={cm.fontWeight('semibold')}>{ev.actor}</span>{' '}
                      <span className={cm.textColor('on-surface-variant')}>{ev.action}</span>
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}

function HeroMeta({ label, value }: { label: string; value: string }) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.sp('px', 4),
        cm.sp('py', 3),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface', 10),
        cm.backdropBlur('md'),
        cm.ring(1),
        cm.ringColor('white', 15),
      )}
    >
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('extrabold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('white', 70),
        )}
      >
        {label}
      </p>
      <p
        className={cm.cn(
          cm.sp('mt', 1),
          cm.textSize('lg'),
          cm.fontWeight('extrabold'),
          cm.tabularNumbers,
        )}
      >
        {value}
      </p>
    </div>
  )
}
