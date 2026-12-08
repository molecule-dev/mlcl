import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { copyTextWithFallback } from '@molecule/app-clipboard'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Collaborator {
  id: string
  map_id: string
  user_id: string | null
  email: string | null
  role: 'viewer' | 'commenter' | 'editor'
  accepted_at: string | null
}

interface MapDetail {
  id: string
  title: string
  is_public: boolean
  public_slug: string | null
  owner_id: string
}

const ROLE_BADGE: Record<Collaborator['role'], string> = {
  get editor() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary-fixed'),
      getClassMap().textColor('on-tertiary-fixed'),
    )
  },
  get commenter() {
    return getClassMap().cn(
      getClassMap().bgColor('primary-fixed'),
      getClassMap().textColor('on-primary-fixed'),
    )
  },
  get viewer() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
}

const initialsFor = (input: string | null): string => {
  if (!input) return '··'
  const trimmed = input.trim()
  if (!trimmed) return '··'
  const parts = trimmed.split(/[\s@.]+/).filter(Boolean)
  return (parts[0]?.[0] ?? '·').toUpperCase() + (parts[1]?.[0] ?? '').toUpperCase()
}

export function Share() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [map, setMap] = useState<MapDetail | null>(null)
  const [collabs, setCollabs] = useState<Collaborator[]>([])
  const [loading, setLoading] = useState(true)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<'viewer' | 'commenter' | 'editor'>('editor')
  const [inviting, setInviting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      const [mapRes, collabRes] = await Promise.all([
        http.get<MapDetail>(`/maps/${id}`),
        http.get<Collaborator[]>(`/collaborators?map_id=${id}`),
      ])
      setMap(mapRes?.data ?? null)
      setCollabs(collabRes?.data ?? [])
      setError(null)
    } catch (error) {
      logError('share.load', error)
      setError(t('share.loadError', {}, { defaultValue: 'Could not load sharing settings.' }))
    } finally {
      setLoading(false)
    }
  }, [http, id, t])

  useEffect(() => {
    void load()
  }, [load])

  const handleInvite = async () => {
    if (!id || !inviteEmail.trim()) return
    setInviting(true)
    setInfo(null)
    try {
      await http.post('/collaborators', {
        map_id: id,
        email: inviteEmail.trim(),
        role: inviteRole,
      })
      setInviteEmail('')
      setInfo(
        t(
          'share.inviteSuccess',
          { email: inviteEmail.trim() },
          { defaultValue: 'Invited {{email}}.' },
        ),
      )
      await load()
    } catch (error) {
      logError('share.invite', error)
      setError(t('share.inviteError', {}, { defaultValue: 'Could not send invite.' }))
    } finally {
      setInviting(false)
    }
  }

  const handleRoleChange = async (collabId: string, role: Collaborator['role']) => {
    setBusyId(collabId)
    try {
      await http.patch(`/collaborators/${collabId}`, { role })
      setCollabs((prev) => prev.map((c) => (c.id === collabId ? { ...c, role } : c)))
    } catch (error) {
      logError('share.roleChange', error)
      setError(t('share.roleError', {}, { defaultValue: 'Could not update role.' }))
    } finally {
      setBusyId(null)
    }
  }

  const handleRevoke = async (collabId: string) => {
    setBusyId(collabId)
    try {
      await http.delete(`/collaborators/${collabId}`)
      setCollabs((prev) => prev.filter((c) => c.id !== collabId))
    } catch (error) {
      logError('share.revoke', error)
      setError(t('share.revokeError', {}, { defaultValue: 'Could not remove collaborator.' }))
    } finally {
      setBusyId(null)
    }
  }

  const handleTogglePublic = async (next: boolean) => {
    if (!id || !map) return
    try {
      const slug = next
        ? map.public_slug ||
          `${
            map.title
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, '')
              .slice(0, 32) || 'map'
          }-${id.slice(0, 8)}`
        : null
      const res = await http.patch<MapDetail>(`/maps/${id}`, {
        is_public: next,
        public_slug: slug,
      })
      if (res?.data) setMap(res.data)
    } catch (error) {
      logError('share.togglePublic', error)
      setError(t('share.publicError', {}, { defaultValue: 'Could not update link access.' }))
    }
  }

  const shareUrl =
    map?.public_slug && map.is_public && typeof window !== 'undefined'
      ? `${window.location.origin}/public/${map.public_slug}`
      : ''

  const handleCopy = async () => {
    if (!shareUrl) return
    if (await copyTextWithFallback(shareUrl)) {
      setInfo(t('share.copySuccess', {}, { defaultValue: 'Link copied.' }))
    } else {
      setError(t('share.copyError', {}, { defaultValue: 'Could not copy link.' }))
    }
  }

  return (
    <div className={cm.cn(cm.stack(8), cm.maxW('3xl'))}>
      <header className={cm.stack(2)}>
        <Link
          to={id ? `/maps/${id}` : '/maps'}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textColor('primary'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>arrow_back</span>
          {t('share.backToMap', {}, { defaultValue: 'Back to map' })}
        </Link>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('share.title', {}, { defaultValue: 'Share this map' })}
        </h1>
        {map?.title && (
          <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
            {map.title}
          </p>
        )}
      </header>

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('error-container', 30),
            cm.textColor('on-error-container'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
          )}
        >
          {error}
        </div>
      )}
      {info && (
        <div
          role="status"
          className={cm.cn(
            cm.sp('p', 4),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('tertiary-container', 30),
            cm.textColor('on-tertiary-container'),
            cm.borderWidth(),
            cm.borderColor('tertiary', undefined, 30),
          )}
        >
          {info}
        </div>
      )}

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.stack(4),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('share.invite.title', {}, { defaultValue: 'Invite by email' })}
        </h2>
        <div className={cm.cn(cm.flex({ gap: 'sm' }), cm.flexWrap('wrap'))}>
          <input
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder={t(
              'auth.passwordPlaceholderNameCompany',
              {},
              { defaultValue: 'name@company.com' },
            )}
            data-mol-id="share-invite-email"
            className={cm.cn(
              cm.flex1,
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.minW({ px: 240 }),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(0),
              cm.outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.transition('all'),
            )}
          />
          <select
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as 'viewer' | 'commenter' | 'editor')}
            data-mol-id="share-invite-role"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(0),
              cm.outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
            )}
          >
            <option value="editor">{t('nav.editor', {}, { defaultValue: 'Editor' })}</option>
            <option value="commenter">
              {t('share.role.commenter', {}, { defaultValue: 'Commenter' })}
            </option>
            <option value="viewer">{t('share.role.viewer', {}, { defaultValue: 'Viewer' })}</option>
          </select>
          <button
            type="button"
            onClick={handleInvite}
            disabled={inviting || !inviteEmail.trim() || !id}
            data-mol-id="share-invite-button"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.cornerRadius('xl'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.textColor('on-primary'),
              cm.shadow('md'),
              cm.when({ on: 'disabled' }).opacity(50),
              cm.when({ on: 'disabled' }).cursor('not-allowed'),
            )}
          >
            {inviting
              ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
              : t('share.invite.button', {}, { defaultValue: 'Invite' })}
          </button>
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.stack(4),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('share.collaborators.title', {}, { defaultValue: 'People with access' })}
        </h2>
        {loading ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : collabs.length === 0 ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
            {t(
              'share.collaborators.empty',
              {},
              {
                defaultValue:
                  'No collaborators yet — invite teammates to start branching together.',
              },
            )}
          </p>
        ) : (
          <ul className={cm.stack(3)} data-mol-id="share-collaborator-list">
            {collabs.map((c) => (
              <li
                key={c.id}
                data-mol-id="share-collaborator"
                data-collab-id={c.id}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                  cm.sp('p', 3),
                  cm.cornerRadius('xl'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0))}>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(10),
                      cm.h(10),
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.flexShrink(0),
                    )}
                  >
                    {initialsFor(c.email)}
                  </span>
                  <div className={cm.cn(cm.spaceBetween(1, 'vertical'), cm.minW(0))}>
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                        cm.textTruncate,
                      )}
                    >
                      {c.email ??
                        t('share.unnamedCollaborator', {}, { defaultValue: 'Pending invite' })}
                    </span>
                    <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {c.accepted_at
                        ? t('share.accepted', {}, { defaultValue: 'Accepted' })
                        : t('share.pending', {}, { defaultValue: 'Pending invite' })}
                    </span>
                  </div>
                </div>
                <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                  <select
                    value={c.role}
                    onChange={(e) => handleRoleChange(c.id, e.target.value as Collaborator['role'])}
                    disabled={busyId === c.id}
                    data-mol-id="share-collaborator-role"
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.cornerRadius('full'),
                      cm.borderWidth(0),
                      cm.outline('none'),
                      cm.when({ on: 'focus' }).ring(2),
                      cm.when({ on: 'focus' }).ringColor('primary', 30),
                      cm.when({ on: 'disabled' }).opacity(60),
                      ROLE_BADGE[c.role],
                    )}
                  >
                    <option value="editor">
                      {t('nav.editor', {}, { defaultValue: 'Editor' })}
                    </option>
                    <option value="commenter">
                      {t('share.role.commenter', {}, { defaultValue: 'Commenter' })}
                    </option>
                    <option value="viewer">
                      {t('share.role.viewer', {}, { defaultValue: 'Viewer' })}
                    </option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleRevoke(c.id)}
                    disabled={busyId === c.id}
                    data-mol-id="share-collaborator-revoke"
                    title={t('share.revoke', {}, { defaultValue: 'Remove access' })}
                    aria-label={t('share.revoke', {}, { defaultValue: 'Remove access' })}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(8),
                      cm.h(8),
                      cm.cornerRadius('full'),
                      cm.when({ on: 'hover' }).bgColor('error-container', 40),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'disabled' }).opacity(60),
                    )}
                  >
                    <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
                      close
                    </span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.stack(4),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <div className={cm.flex({ justify: 'between', align: 'center' })}>
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('share.link.title', {}, { defaultValue: 'Public link' })}
          </h2>
          <button
            type="button"
            onClick={() => handleTogglePublic(!map?.is_public)}
            disabled={!map || !id}
            data-mol-id="share-public-toggle"
            aria-pressed={!!map?.is_public}
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.w(11),
              cm.h(6),
              cm.cornerRadius('full'),
              cm.transition('colors'),
              map?.is_public
                ? cm.cn(cm.bgColor('primary'), cm.justifyContent('end'))
                : cm.cn(cm.bgColor('surface-container-high'), cm.justifyContent('start')),
            )}
          >
            <span
              className={cm.cn(
                cm.w(5),
                cm.h(5),
                cm.cornerRadius('full'),
                cm.bgColor('on-primary'),
                cm.shadow('md'),
                cm.sp('mx', 0.5),
              )}
            />
          </button>
        </div>
        {map?.is_public ? (
          <div className={cm.cn(cm.flex({ gap: 'sm' }), cm.flexWrap('wrap'))}>
            <input
              type="text"
              readOnly
              value={shareUrl}
              data-mol-id="share-public-url"
              className={cm.cn(
                cm.flex1,
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.minW({ px: 240 }),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(0),
                cm.outline('none'),
                cm.fontFamily('mono'),
              )}
            />
            <button
              disabled={!shareUrl}
              type="button"
              onClick={handleCopy}
              data-mol-id="share-copy-button"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
                content_copy
              </span>
              {t('common.copy', {}, { defaultValue: 'Copy' })}
            </button>
          </div>
        ) : (
          <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
            {t(
              'share.link.disabledHint',
              {},
              { defaultValue: 'Toggle on to mint a public read-only link to this map.' },
            )}
          </p>
        )}
      </section>
    </div>
  )
}

export default Share
