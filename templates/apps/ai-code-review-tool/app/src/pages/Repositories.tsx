import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Repository {
  id: string
  full_name: string
  provider: 'github' | 'gitlab' | 'bitbucket' | 'self_hosted'
  default_branch: string | null
  sync_status: 'pending' | 'synced' | 'error'
  last_sync_at: string | null
}

const STATUS_TINT: Record<string, { bg: string; fg: string; label: string }> = {
  pending: {
    get bg() {
      return getClassMap().bgColor('cyan-500', 15)
    },
    get fg() {
      return getClassMap().textColor('cyan-600')
    },
    label: 'Pending',
  },
  synced: {
    get bg() {
      return getClassMap().bgColor('emerald-500', 15)
    },
    get fg() {
      return getClassMap().textColor('success')
    },
    label: 'Synced',
  },
  error: {
    get bg() {
      return getClassMap().bgColor('red-500', 15)
    },
    fg: 'text-error',
    label: 'Error',
  },
}

const PROVIDER_ICON: Record<string, string> = {
  github: 'hub',
  gitlab: 'merge_type',
  bitbucket: 'corporate_fare',
  self_hosted: 'storage',
}

export function Repositories() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [repos, setRepos] = useState<Repository[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [connectOpen, setConnectOpen] = useState(false)
  const [connectFullName, setConnectFullName] = useState('')
  const [connectProvider, setConnectProvider] = useState<'github' | 'gitlab'>('github')
  const [connectBusy, setConnectBusy] = useState(false)
  const [connectError, setConnectError] = useState<string | null>(null)

  const loadRepos = () => {
    setLoading(true)
    setError(null)
    http
      .get('/api/repositories')
      .catch(() => null)
      .then((res) => setRepos(unwrapList<Repository>(res)))
      .catch(() =>
        setError(t('repositories.loadError', {}, { defaultValue: 'Failed to load repositories.' })),
      )
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/api/repositories')
      .catch(() => null)
      .then((res) => {
        if (!cancelled) setRepos(unwrapList<Repository>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(
            t('repositories.loadError', {}, { defaultValue: 'Failed to load repositories.' }),
          )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!connectFullName.trim()) {
      setConnectError(
        t('repositories.fullNameRequired', {}, { defaultValue: 'Repository name is required.' }),
      )
      return
    }
    setConnectBusy(true)
    setConnectError(null)
    try {
      const res = await http.post('/api/repositories', {
        provider: connectProvider,
        full_name: connectFullName.trim(),
        default_branch: 'main',
      })
      const created = unwrapSingle<Repository>(res)
      track({
        name: 'repo.connected',
        properties: {
          repository_id: created?.id,
          provider: connectProvider,
          full_name: created?.full_name ?? connectFullName.trim(),
        },
      })
      setConnectFullName('')
      setConnectOpen(false)
      loadRepos()
    } catch (err) {
      setConnectError(
        err instanceof Error
          ? err.message
          : t('repositories.connectError', {}, { defaultValue: 'Failed to connect repository.' }),
      )
    } finally {
      setConnectBusy(false)
    }
  }

  return (
    <div className={cm.cn(cm.flex1, cm.sp('px', 8), cm.sp('py', 8), cm.stack(6))}>
      <header
        className={cm.flex({ align: 'baseline', justify: 'between', wrap: 'wrap', gap: 'md' })}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
              cm.fontFamily('mono'),
            )}
          >
            {t(
              'repositories.eyebrow',
              { appName: APP_NAME },
              { defaultValue: '{{appName}} · integrations' },
            )}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.sp('mt', 1),
              cm.letterSpacing('tight'),
            )}
          >
            {t('repositories.heading', {}, { defaultValue: 'Repositories' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'repositories.subheading',
              { appName: APP_NAME },
              {
                defaultValue:
                  'Connected source repositories that {{appName}} reviews on every push.',
              },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConnectOpen((v) => !v)}
          aria-expanded={connectOpen}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('full'),
            cm.bgColor('primary-dark'),
            cm.textColor('white'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
            cm.shadow('sm'),
            cm.shadowColor('primary', 30),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            add_link
          </span>
          {connectOpen
            ? t('common.cancel', {}, { defaultValue: 'Cancel' })
            : t('repositories.connectCta', {}, { defaultValue: 'Connect repository' })}
        </button>
      </header>

      {connectOpen ? (
        <form
          onSubmit={handleConnect}
          className={cm.cn(
            cm.sp('p', 5),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.stack(4),
          )}
        >
          <div>
            <label
              htmlFor="repo-provider"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('mono'),
                cm.sp('mb', 1),
                cm.display('block'),
              )}
            >
              {t('repositories.providerLabel', {}, { defaultValue: 'Provider' })}
            </label>
            <select
              id="repo-provider"
              value={connectProvider}
              onChange={(e) => setConnectProvider(e.target.value as 'github' | 'gitlab')}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('md'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
              )}
            >
              <option value="github">GitHub</option>
              <option value="gitlab">GitLab</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="repo-full-name"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('mono'),
                cm.sp('mb', 1),
                cm.display('block'),
              )}
            >
              {t('repositories.fullNameLabel', {}, { defaultValue: 'Full name (owner/repo)' })}
            </label>
            <input
              id="repo-full-name"
              type="text"
              value={connectFullName}
              onChange={(e) => setConnectFullName(e.target.value)}
              placeholder={t(
                'repositories.fullNamePlaceholder',
                {},
                { defaultValue: 'e.g. yourorg/your-repo' },
              )}
              required
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('md'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.fontFamily('mono'),
              )}
            />
          </div>
          {connectError ? (
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}>{connectError}</p>
          ) : null}
          <button
            type="submit"
            disabled={connectBusy}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.bgColor('primary-dark'),
              cm.textColor('white'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.shadow('sm'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            {connectBusy
              ? t('repositories.connecting', {}, { defaultValue: 'Connecting…' })
              : t('repositories.connectSubmit', {}, { defaultValue: 'Add repository' })}
          </button>
        </form>
      ) : null}

      {error ? (
        <p className={cm.cn(cm.sp('py', 4), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textMuted)}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : repos.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textMuted)}>
          {t(
            'repositories.empty',
            {},
            {
              defaultValue:
                'No repositories connected yet — use the Connect button above to add one.',
            },
          )}
        </p>
      ) : (
        <ul
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.gap(4),
          )}
        >
          {repos.map((repo) => {
            const tint = STATUS_TINT[repo.sync_status] ?? STATUS_TINT.pending!
            const providerIcon = PROVIDER_ICON[repo.provider] ?? 'storage'
            const last = repo.last_sync_at
              ? new Date(repo.last_sync_at).toLocaleDateString()
              : t('repositories.never', {}, { defaultValue: 'Never' })
            const shortName = repo.full_name.split('/').pop() ?? repo.full_name
            return (
              <li key={repo.id}>
                <Link
                  to={`/repos/${repo.id}`}
                  className={cm.cn(
                    cm.sp('p', 5),
                    cm.flex({ direction: 'col', gap: 'md' }),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.bgColor('surface-container-lowest'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).shadow('md'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.transition('all'),
                    'group',
                  )}
                >
                  <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                    <span
                      className={cm.cn(
                        cm.w(9),
                        cm.h(9),
                        cm.cornerRadius('lg'),
                        cm.bgColor('inverse-surface'),
                        cm.textColor('inverse-on-surface'),
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                      )}
                      aria-hidden="true"
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                        {providerIcon}
                      </span>
                    </span>
                    <span
                      className={cm.cn(cm.flex({ direction: 'col' }), cm.minW(0), cm.flexFactor(1))}
                    >
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                          cm.textColor('on-surface'),
                          cm.when({ group: 'hover' }).textColor('primary'),
                          cm.textTruncate,
                        )}
                      >
                        {shortName}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontFamily('mono'),
                          cm.textColor('on-surface-variant'),
                          cm.textTruncate,
                        )}
                      >
                        {repo.full_name}
                      </span>
                    </span>
                    <span
                      className={cm.cn(
                        cm.sp('px', 2.5),
                        cm.sp('py', 1),
                        cm.cornerRadius('md'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('extrabold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.fontFamily('mono'),
                        cm.flexShrink(0),
                        tint.bg,
                        tint.fg,
                      )}
                    >
                      {t(
                        `repositories.status.${repo.sync_status}`,
                        {},
                        { defaultValue: tint.label },
                      )}
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                      cm.textSize('xs'),
                      cm.fontFamily('mono'),
                      cm.tabularNumbers,
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <span className={cm.flex({ align: 'center', gap: 'xs' })}>
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                        aria-hidden="true"
                      >
                        account_tree
                      </span>
                      {repo.default_branch ?? 'main'}
                    </span>
                    <span className={cm.sp('ml', 'auto')}>
                      {t(
                        'repositories.lastSync',
                        { when: last },
                        { defaultValue: 'Last sync {{when}}' },
                      )}
                    </span>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
