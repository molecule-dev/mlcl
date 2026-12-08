import { type FormEvent, useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { SecretsManagerLayout } from '../components/SecretsManagerLayout.js'
import { SecretStatusPill, type SecretStatusTone } from '../components/SecretStatusPill.js'

interface TokenApi {
  id: string
  name: string
  scopes?: { vault_ids?: string[]; permissions?: string[] }
  expires_at?: string | null
  last_used_at?: string | null
  revoked_at?: string | null
  created_at?: string | null
  token?: string
}

const PERMISSIONS = ['read', 'write', 'rotate'] as const

const tone = (token: TokenApi): SecretStatusTone => {
  if (token.revoked_at) return 'revoked'
  if (token.expires_at && new Date(token.expires_at).getTime() < Date.now()) return 'expired'
  return 'active'
}

export function ApiTokens() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [tokens, setTokens] = useState<TokenApi[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [perms, setPerms] = useState<Set<(typeof PERMISSIONS)[number]>>(new Set(['read']))
  const [submitting, setSubmitting] = useState(false)
  const [plaintext, setPlaintext] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const reload = async () => {
    try {
      const res = await http.get<TokenApi[]>('/api/api-tokens')
      setTokens(Array.isArray(res.data) ? (res.data as TokenApi[]) : [])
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

  const togglePerm = (p: (typeof PERMISSIONS)[number]) => {
    setPerms((prev) => {
      const next = new Set(prev)
      if (next.has(p)) next.delete(p)
      else next.add(p)
      if (next.size === 0) next.add('read')
      return next
    })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setSubmitting(true)
    try {
      const res = await http.post<TokenApi>('/api/api-tokens', {
        name: name.trim(),
        scopes: { vault_ids: [], permissions: Array.from(perms) },
      })
      const created = res.data as TokenApi | undefined
      if (created?.token) setPlaintext(created.token)
      // Plaintext token shown once in-UI; never enters telemetry.
      void track({ name: 'token.created', properties: { token_id: created?.id } })
      setName('')
      setPerms(new Set(['read']))
      setCreating(false)
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'create failed')
    } finally {
      setSubmitting(false)
    }
  }

  const revoke = async (id: string) => {
    try {
      await http.post(`/api/api-tokens/${id}/revoke`, {})
      void track({ name: 'token.revoked', properties: { token_id: id } })
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'revoke failed')
    }
  }

  const remove = async (id: string) => {
    try {
      await http.delete(`/api/api-tokens/${id}`)
      void track({ name: 'token.deleted', properties: { token_id: id } })
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'delete failed')
    }
  }

  const copyPlaintext = async () => {
    if (!plaintext) return
    if (await copyTextWithFallback(plaintext)) {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }
  }

  return (
    <SecretsManagerLayout
      topAction={
        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          data-mol-id="api-tokens-new-toggle"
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
          {t('apiTokens.new', {}, { defaultValue: 'New token' })}
        </button>
      }
    >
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
              'apiTokens.kicker',
              { count: tokens.length },
              { defaultValue: `${tokens.length} tokens` },
            )}
          </span>
          <h1
            className={cm.cn(
              cm.fontFamily('headline'),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              'text-text',
            )}
          >
            {t('apiTokens.heading', {}, { defaultValue: 'API tokens' })}
          </h1>
          <p className={cm.cn(cm.fontFamily('body'), cm.textSize('sm'), 'text-muted')}>
            {t(
              'apiTokens.subheading',
              { appName: APP_NAME },
              {
                defaultValue:
                  'Personal and service tokens for the {{appName}} CLI and SDK. Plaintext shown once at creation.',
              },
            )}
          </p>
        </header>

        {plaintext ? (
          <div
            data-mol-id="api-tokens-plaintext"
            className={cm.cn(
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('primary', undefined, 40),
              cm.bgColor('primary', 10),
              cm.sp('p', 4),
            )}
          >
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
              )}
            >
              <h3
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('primary'),
                )}
              >
                {t(
                  'apiTokens.plaintext.title',
                  {},
                  { defaultValue: 'New token created — copy now (you will not see it again)' },
                )}
              </h3>
              <button
                type="button"
                onClick={() => setPlaintext(null)}
                aria-label={t('common.close', {}, { defaultValue: 'Close' })}
                className={cm.cn('text-muted hover:text-text')}
              >
                <span aria-hidden="true" className="material-symbols-outlined">
                  close
                </span>
              </button>
            </div>
            <code
              className={cm.cn(
                cm.sp('mt', 3),
                cm.display('block'),
                cm.wordBreak('all'),
                cm.cornerRadius('md'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.bgColor('background'),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.fontFamily('mono'),
                cm.textSize('sm'),
                cm.textColor('primary'),
              )}
            >
              {plaintext}
            </code>
            <button
              type="button"
              onClick={copyPlaintext}
              data-mol-id="api-tokens-copy-plaintext"
              className={cm.cn(
                cm.sp('mt', 2),
                cm.display('inline-flex'),
                cm.h(8),
                cm.alignItems('center'),
                cm.gap(1),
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
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
                {copied ? 'check' : 'content_copy'}
              </span>
              {copied
                ? t('common.copied', {}, { defaultValue: 'Copied' })
                : t('common.copy', {}, { defaultValue: 'Copy' })}
            </button>
          </div>
        ) : null}

        {creating ? (
          <form
            onSubmit={submit}
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(3),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('p', 4),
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
              {t('apiTokens.form.name', {}, { defaultValue: 'Token name' })}
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={120}
                data-mol-id="api-token-name"
                placeholder="ci-runner / personal-cli"
                className={cm.cn(
                  cm.h(9),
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
            <fieldset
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
              <legend>{t('apiTokens.form.scopes', {}, { defaultValue: 'Permissions' })}</legend>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.flexWrap('wrap'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('pt', 1),
                )}
              >
                {PERMISSIONS.map((p) => (
                  <label
                    key={p}
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.cornerRadius('default'),
                      cm.borderWidth(),
                      cm.borderColor('border'),
                      cm.bgColor('background'),
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.fontFamily('mono'),
                      cm.textSize('xs'),
                      'text-text',
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={perms.has(p)}
                      onChange={() => togglePerm(p)}
                      data-mol-id={`api-token-perm-${p}`}
                    />
                    {p}
                  </label>
                ))}
              </div>
            </fieldset>
            <button
              type="submit"
              disabled={submitting || !name.trim()}
              data-mol-id="api-token-submit"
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
                cm.when({ on: 'disabled' }).cursor('not-allowed'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {submitting
                ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                : t('apiTokens.form.submit', {}, { defaultValue: 'Create token' })}
            </button>
          </form>
        ) : null}

        {loading ? (
          <div
            data-mol-id="api-tokens-loading"
            className={cm.cn(
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('p', 6),
              cm.textAlign('center'),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              'text-muted',
            )}
          >
            {t('apiTokens.loading', {}, { defaultValue: 'Loading tokens…' })}
          </div>
        ) : error ? (
          <div
            data-mol-id="api-tokens-error"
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
        ) : tokens.length === 0 ? (
          <div
            data-mol-id="api-tokens-empty"
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.alignItems('center'),
              cm.gap(2),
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
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 28 }), 'text-muted')}
            >
              key
            </span>
            <p className={cm.cn(cm.fontFamily('body'), cm.textSize('sm'), 'text-muted')}>
              {t(
                'apiTokens.empty',
                {},
                {
                  defaultValue:
                    'No API tokens yet — create one to use the CLI or programmatic API.',
                },
              )}
            </p>
          </div>
        ) : (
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
              <span className={cm.cn(cm.flexFactor(1))}>
                {t('form.name', {}, { defaultValue: 'Name' })}
              </span>
              <span className={cm.cn(cm.w(44))}>
                {t('apiTokens.col.permissions', {}, { defaultValue: 'Permissions' })}
              </span>
              <span className={cm.cn(cm.w(24))}>
                {t('nav.status', {}, { defaultValue: 'Status' })}
              </span>
              <span
                className={cm.cn(
                  cm.display('hidden'),
                  cm.w(44),
                  cm.textAlign('right'),
                  cm.when({ from: 'md' }).display('inline'),
                )}
              >
                {t('apiTokens.col.lastUsed', {}, { defaultValue: 'Last used' })}
              </span>
              <span className={cm.cn(cm.w(40), cm.textAlign('right'))}>
                {t('apiTokens.col.actions', {}, { defaultValue: '' })}
              </span>
            </header>
            <ol data-mol-id="api-tokens-list">
              {tokens.map((tok) => (
                <li
                  key={tok.id}
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(3),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('border', undefined, 60),
                    cm.sp('px', 4),
                    cm.sp('py', 2.5),
                    cm.when({ last: true }).borderWidth(0, 'bottom'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flexFactor(1),
                      cm.textTruncate,
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                      'text-text',
                    )}
                  >
                    {tok.name}
                  </span>
                  <span
                    className={cm.cn(
                      cm.w(44),
                      cm.textTruncate,
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 11 }),
                      'text-muted',
                    )}
                  >
                    {(tok.scopes?.permissions ?? []).join(', ') || '—'}
                  </span>
                  <span className={cm.cn(cm.w(24))}>
                    <SecretStatusPill
                      tone={tone(tok)}
                      label={tok.revoked_at ? 'revoked' : 'active'}
                      compact
                    />
                  </span>
                  <span
                    className={cm.cn(
                      cm.display('hidden'),
                      cm.w(44),
                      cm.textAlign('right'),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 11 }),
                      'text-muted',
                      cm.when({ from: 'md' }).display('inline'),
                    )}
                  >
                    {tok.last_used_at ? new Date(tok.last_used_at).toLocaleString() : '—'}
                  </span>
                  <span
                    className={cm.cn(
                      cm.display('flex'),
                      cm.w(40),
                      cm.alignItems('center'),
                      cm.justifyContent('end'),
                      cm.gap(1),
                    )}
                  >
                    {!tok.revoked_at ? (
                      // Two-step destructive confirm (arm → "Revoke this
                      // token?" → commit, 6s auto-disarm, Escape, aria-live)
                      // replacing window.confirm.
                      <ConfirmButton
                        label={t('common.revoke', {}, { defaultValue: 'Revoke' })}
                        confirmLabel={t(
                          'apiTokens.confirmRevoke',
                          {},
                          { defaultValue: 'Revoke this token?' },
                        )}
                        onConfirm={() => revoke(tok.id)}
                        aria-label={t('apiTokens.revoke', {}, { defaultValue: 'Revoke token' })}
                        color="error"
                        size="sm"
                        disarmSeconds={6}
                        data-mol-id={`api-token-revoke-${tok.id}`}
                      />
                    ) : null}
                    {/* Two-step destructive confirm (arm → "Delete this
                        token? …" → commit, 4s auto-disarm — deletion is
                        permanent — Escape, aria-live) replacing
                        window.confirm; the old icon-only button's aria-label
                        is preserved while the visible label shortens. */}
                    <ConfirmButton
                      label={t('common.delete', {}, { defaultValue: 'Delete' })}
                      confirmLabel={t(
                        'apiTokens.confirmDelete',
                        {},
                        { defaultValue: 'Delete this token? This action cannot be undone.' },
                      )}
                      onConfirm={() => remove(tok.id)}
                      aria-label={t('apiTokens.delete', {}, { defaultValue: 'Delete token' })}
                      color="error"
                      size="sm"
                      disarmSeconds={4}
                      data-mol-id={`api-token-delete-${tok.id}`}
                    />
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </SecretsManagerLayout>
  )
}

export default ApiTokens
