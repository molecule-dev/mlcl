import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface ApiKey {
  id: string
  name: string
  key_masked: string
  scopes: string[]
  last_used_at?: string | null
  created_at: string
  // Plaintext returned ONCE on creation; never persisted, never re-readable.
  key?: string
}

function fmtDate(iso?: string | null, neverLabel = 'never'): string {
  if (!iso) return neverLabel
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function APIKeys() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [keys, setKeys] = useState<ApiKey[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newKeyName, setNewKeyName] = useState('')
  const [revealedKey, setRevealedKey] = useState<{ name: string; secret: string } | null>(null)
  const [revealCopied, setRevealCopied] = useState(false)
  // Revoke is destructive and irreversible — the first tap ARMS the row
  // (label flips to a confirm), the second tap within the window executes.
  const [pendingRevokeId, setPendingRevokeId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/api_keys')
      .then((res) => {
        if (!cancelled) setKeys(unwrapList<ApiKey>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('apiKeys.loadError', {}, { defaultValue: 'Failed to load API keys.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!newKeyName.trim() || creating) return
    setCreating(true)
    http
      .post<ApiKey>('/api/api_keys', { name: newKeyName.trim(), scopes: ['read'] })
      .then((res) => {
        const created = (
          res?.data && typeof res.data === 'object'
            ? ((res.data as { data?: ApiKey }).data ?? (res.data as ApiKey))
            : null
        ) as ApiKey | null
        if (created) {
          setKeys((prev) => [...prev, { ...created, key: undefined }])
          // Surface the plaintext key ONCE — the server never returns it again.
          if (created.key) {
            setRevealedKey({ name: created.name, secret: created.key })
            setRevealCopied(false)
          }
          track({ name: 'api_key.created', properties: { id: created.id } })
        } else {
          http
            .get('/api/api_keys')
            .then((r) => setKeys(unwrapList<ApiKey>(r)))
            .catch(() => {
              /* ignore */
            })
        }
        setNewKeyName('')
        setShowCreateForm(false)
      })
      .catch(() => {
        setError(t('apiKeys.createError', {}, { defaultValue: 'Could not create API key.' }))
      })
      .finally(() => setCreating(false))
  }

  function handleCopyRevealed() {
    if (!revealedKey) return
    void copyTextWithFallback(revealedKey.secret).then((copied) => {
      if (!copied) return
      setRevealCopied(true)
    })
  }

  function handleRevoke(id: string) {
    if (pendingRevokeId !== id) {
      setPendingRevokeId(id)
      setActionError(null)
      // Disarm if the user walks away — the destructive window is short.
      window.setTimeout(() => {
        setPendingRevokeId((current) => (current === id ? null : current))
      }, 4000)
      return
    }
    setPendingRevokeId(null)
    const snapshot = keys
    setKeys((prev) => prev.filter((k) => k.id !== id))
    http.delete(`/api/api_keys/${id}`).catch(() => {
      // Optimistic remove failed — put the key back and say so.
      setKeys(snapshot)
      setActionError(t('apiKeys.revokeError', {}, { defaultValue: 'Could not revoke key.' }))
    })
    track({ name: 'api_key.revoked', properties: { id } })
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(6, 'vertical'))}>
      <header className={cm.flex({ align: 'center', justify: 'between' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.sp('mb', 2),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
              cm.fontFamily('mono'),
            )}
          >
            {t('apiKeys.eyebrow', {}, { defaultValue: 'AUTH' })}
          </p>
          <h1
            className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {t('apiKeys.heading', {}, { defaultValue: 'API keys' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 1))}
          >
            {t(
              'apiKeys.subheading',
              {},
              { defaultValue: 'Personal and project keys, scoped per environment.' },
            )}
          </p>
          {!loading && !error && keys.length > 0 ? (
            <div className={cm.cn(cm.flex({ gap: 'sm', wrap: 'wrap' }), cm.sp('mt', 4))}>
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.roundedFull,
                  cm.bgColor('primary-container'),
                  cm.textColor('primary'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.fontFamily('mono'),
                )}
              >
                {t(
                  'apiKeys.totalCount',
                  { count: keys.length },
                  { defaultValue: '{{count}} active keys' },
                )}
              </span>
            </div>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          aria-expanded={showCreateForm}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('semibold'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.cornerRadius('md'),
          )}
        >
          {showCreateForm
            ? t('common.cancel', {}, { defaultValue: 'Cancel' })
            : t('apiKeys.createCta', {}, { defaultValue: 'Create key' })}
        </button>
      </header>

      {revealedKey ? (
        <section
          data-revealed-key={revealedKey.secret}
          className={cm.cn(
            cm.card(),
            cm.sp('p', 5),
            cm.borderWidth(2),
            cm.borderColor('emerald-500'),
          )}
        >
          <header
            className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 3))}
          >
            <div>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('emerald-400'),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('bold'),
                )}
              >
                {t('apiKeys.revealEyebrow', {}, { defaultValue: 'COPY_NOW · ONE_TIME_VIEW' })}
              </p>
              <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'), cm.sp('mt', 1))}>
                {t(
                  'apiKeys.revealHeading',
                  { name: revealedKey.name },
                  { defaultValue: 'Your new key for "{{name}}"' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mt', 1),
                )}
              >
                {t(
                  'apiKeys.revealHelp',
                  {},
                  {
                    defaultValue:
                      'This is the only time the full key is shown. Copy it now and store it securely — we keep only a hash.',
                  },
                )}
              </p>
            </div>
          </header>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}>
            <code
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.bgColor('secondary'),
                cm.textColor('on-secondary'),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('sm'),
                cm.flexFactor(1),
                cm.wordBreak('all'),
              )}
              data-testid="revealed-key-value"
            >
              {revealedKey.secret}
            </code>
            <button
              disabled={!!revealedKey}
              type="button"
              onClick={handleCopyRevealed}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('semibold'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('md'),
              )}
            >
              {revealCopied
                ? t('common.copiedBang', {}, { defaultValue: 'Copied!' })
                : t('apiKeys.copyCta', {}, { defaultValue: 'Copy key' })}
            </button>
            <button
              type="button"
              onClick={() => setRevealedKey(null)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('apiKeys.dismissCta', {}, { defaultValue: 'Dismiss' })}
            </button>
          </div>
        </section>
      ) : null}

      {showCreateForm ? (
        <section className={cm.cn(cm.card(), cm.sp('p', 5))}>
          <form
            onSubmit={handleCreate}
            className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}
          >
            <input
              type="text"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder={t(
                'apiKeys.labelHint',
                {},
                { defaultValue: 'Key label (e.g. CI pipeline)' },
              )}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.flexFactor(1),
                cm.minW({ px: 260 }),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('sm'),
              )}
            />
            <button
              type="submit"
              disabled={!newKeyName.trim() || creating}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('semibold'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('md'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {creating
                ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                : t('common.create', {}, { defaultValue: 'Create' })}
            </button>
          </form>
        </section>
      ) : null}

      {actionError ? (
        <p role="alert" className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>
          {actionError}
        </p>
      ) : null}

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : keys.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t(
            'apiKeys.empty',
            {},
            { defaultValue: 'No API keys yet — create your first key to get started.' },
          )}
        </p>
      ) : (
        <section className={cm.cn(cm.card(), cm.overflow('hidden'))}>
          {/* Six columns cannot fit a 390px phone — scroll horizontally
              instead of crushing the cells. */}
          <div className={cm.overflow('auto', 'x')}>
            <table className={cm.cn(cm.w('full'), cm.minW({ px: 640 }))}>
              <thead
                className={cm.cn(
                  cm.bgColor('surface-container'),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wide'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <tr>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                    {t('form.name', {}, { defaultValue: 'Name' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                    {t('apiKeys.col.key', {}, { defaultValue: 'Key' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                    {t('apiKeys.col.scopes', {}, { defaultValue: 'Scopes' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                    {t('apiKeys.col.lastUsed', {}, { defaultValue: 'Last used' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                    {t('apiKeys.col.created', {}, { defaultValue: 'Created' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}></th>
                </tr>
              </thead>
              <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant'))}>
                {keys.map((k) => (
                  <tr
                    key={k.id}
                    className={cm.cn(cm.when({ on: 'hover' }).bgColor('surface-container'))}
                  >
                    <td
                      className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.fontWeight('semibold'))}
                    >
                      {k.name}
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                      <code
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontFamily('mono'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {k.key_masked}
                      </code>
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                      <div className={cm.cn(cm.flex({ gap: 'sm' }), cm.flexWrap('wrap'))}>
                        {(k.scopes ?? []).map((s) => (
                          <span
                            key={s}
                            className={cm.cn(
                              cm.sp('px', 2),
                              cm.textSize('xs'),
                              cm.fontWeight('semibold'),
                              cm.roundedFull,
                              cm.bgColor('surface-container'),
                              cm.fontFamily('mono'),
                              cm.textColor('on-surface-variant'),
                            )}
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.whiteSpace('nowrap'),
                      )}
                    >
                      {fmtDate(k.last_used_at, t('apiKeys.never', {}, { defaultValue: 'never' }))}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.whiteSpace('nowrap'),
                      )}
                    >
                      {fmtDate(k.created_at)}
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                      <button
                        type="button"
                        onClick={() => handleRevoke(k.id)}
                        aria-label={
                          pendingRevokeId === k.id
                            ? t(
                                'apiKeys.confirmRevokeAria',
                                { name: k.name },
                                { defaultValue: 'Confirm revoke of {{name}}' },
                              )
                            : t(
                                'apiKeys.revokeAria',
                                { name: k.name },
                                { defaultValue: 'Revoke key {{name}}' },
                              )
                        }
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.roundedFull,
                          pendingRevokeId === k.id
                            ? cm.cn(cm.bgColor('error'), cm.textColor('on-error'))
                            : cm.cn(
                                cm.textColor('error'),
                                cm.when({ on: 'hover' }).bgColor('error', 10),
                              ),
                        )}
                      >
                        {pendingRevokeId === k.id
                          ? t('apiKeys.confirmRevoke', {}, { defaultValue: 'Confirm?' })
                          : t('common.revoke', {}, { defaultValue: 'Revoke' })}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
