import { useCallback, useEffect, useMemo, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation, useUser } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import type { RecordingCardData } from '../components/RecordingCard.js'
import { RecordingCard } from '../components/RecordingCard.js'

interface RecordingRow {
  id: string
  title: string
  thumbnail_url?: string | null
  duration_ms?: number | null
  view_count?: number | null
  visibility?: 'private' | 'workspace' | 'public' | 'password'
  status?: string | null
  created_at?: string | null
}

interface ProfileData {
  bio: string
  jobTitle: string
}

interface UserRow {
  id: string
  email?: string | null
  name?: string | null
}

interface UserReadEnvelope {
  props?: UserRow
}

interface SettingsPayload {
  screenSharing?: Record<string, unknown>
  screenSharingProfile?: Partial<ProfileData>
}

interface SettingsEnvelope {
  settings?: SettingsPayload
}

function extractSettings(payload: unknown): SettingsPayload | null {
  if (!payload || typeof payload !== 'object') return null
  const data = payload as SettingsEnvelope
  return data.settings ?? (payload as SettingsPayload)
}

const DEFAULT_PROFILE: ProfileData = {
  bio: '',
  jobTitle: '',
}

function extractUser(payload: unknown): UserRow | null {
  if (!payload || typeof payload !== 'object') return null
  const data = payload as UserReadEnvelope & UserRow
  if (data.props && typeof data.props === 'object') return data.props
  if ('id' in data && typeof (data as UserRow).id === 'string') return data as UserRow
  return null
}

function unwrapList(payload: unknown): RecordingRow[] {
  if (Array.isArray(payload)) return payload as RecordingRow[]
  if (payload && typeof payload === 'object') {
    const data = (payload as { data?: unknown }).data
    if (Array.isArray(data)) return data as RecordingRow[]
  }
  return []
}

function rowToCard(r: RecordingRow): RecordingCardData {
  return {
    id: r.id,
    title: r.title || 'Untitled recording',
    thumbnail_url: r.thumbnail_url ?? null,
    duration_seconds: Math.round((r.duration_ms ?? 0) / 1000),
    view_count: r.view_count ?? 0,
    visibility:
      r.visibility === 'public' ? 'public' : r.visibility === 'workspace' ? 'team' : 'private',
    status: r.status === 'processing' ? 'processing' : 'ready',
    created_at: r.created_at ?? undefined,
    posterEmoji: '🎬',
  }
}

function deriveInitials(name: string, email: string): string {
  const candidate = (name || email || `${APP_NAME} user`).trim()
  if (!candidate) return '··'
  const parts = candidate.split(/[@\s._-]+/).filter(Boolean)
  if (parts.length === 0) return '··'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const sessionUser = useUser<{ id: string; email?: string; name?: string }>()
  const userId = sessionUser?.id ?? ''

  const [user, setUser] = useState<UserRow | null>(null)
  const [profile, setProfile] = useState<ProfileData>(DEFAULT_PROFILE)
  const [savedProfile, setSavedProfile] = useState<ProfileData>(DEFAULT_PROFILE)
  const [displayName, setDisplayName] = useState('')
  const [savedDisplayName, setSavedDisplayName] = useState('')
  const [recordings, setRecordings] = useState<RecordingRow[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saved' | 'error'>('idle')

  const refresh = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    setError(null)
    try {
      // Identity (name/email) comes from the user resource; the profile slice
      // (bio/job title) lives in oauthData, which the platform user resource
      // never returns on reads — it is served by the server-side
      // /api/settings channel instead.
      const [userRes, settingsRes, recRes] = await Promise.all([
        http.get<UserReadEnvelope>(`/api/users/${userId}`),
        http.get<SettingsEnvelope>('/api/settings'),
        http.get('/api/recordings'),
      ])
      const row = extractUser(userRes?.data)
      setUser(row)
      const stored = (extractSettings(settingsRes?.data)?.screenSharingProfile ??
        {}) as Partial<ProfileData>
      const merged: ProfileData = {
        bio: stored.bio ?? '',
        jobTitle: stored.jobTitle ?? '',
      }
      setProfile(merged)
      setSavedProfile(merged)
      const name = row?.name ?? sessionUser?.name ?? ''
      setDisplayName(name)
      setSavedDisplayName(name)
      setRecordings(unwrapList(recRes?.data))
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('nav.failedToLoadProfile', {}, { defaultValue: 'Failed to load profile.' }),
      )
    } finally {
      setLoading(false)
    }
  }, [http, userId, sessionUser?.name, t])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const dirty = useMemo(
    () =>
      JSON.stringify(profile) !== JSON.stringify(savedProfile) || displayName !== savedDisplayName,
    [profile, savedProfile, displayName, savedDisplayName],
  )

  const handleSave = async () => {
    if (!userId) return
    setSaving(true)
    setError(null)
    setSaveStatus('idle')
    try {
      // Display name is a first-class user field (PATCH /api/users/:id); the
      // bio/job-title slice goes through the server-side /api/settings
      // channel because oauthData is write-only on the user resource.
      await Promise.all([
        http.patch<UserReadEnvelope>(`/api/users/${userId}`, {
          name: displayName.trim() || null,
        }),
        http.patch<SettingsEnvelope>('/api/settings', {
          screenSharingProfile: profile,
        }),
      ])
      setSavedProfile(profile)
      setSavedDisplayName(displayName)
      setSaveStatus('saved')
      setEditing(false)
      track({
        name: 'profile.updated',
        properties: { user_id: userId, name_changed: displayName.trim() !== savedDisplayName },
      })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('common.saveFailed', {}, { defaultValue: 'Save failed.' }),
      )
      setSaveStatus('error')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    setProfile(savedProfile)
    setDisplayName(savedDisplayName)
    setEditing(false)
    setSaveStatus('idle')
    setError(null)
  }

  const totalViews = recordings.reduce((sum, r) => sum + (r.view_count ?? 0), 0)
  const publicRecordings = useMemo(
    () =>
      recordings
        .filter((r) => r.visibility === 'public')
        .slice(0, 3)
        .map(rowToCard),
    [recordings],
  )
  const allCards = useMemo(() => recordings.slice(0, 6).map(rowToCard), [recordings])
  const featuredCards = publicRecordings.length > 0 ? publicRecordings : allCards

  const fallbackName = user?.email ?? sessionUser?.email ?? ''
  const visibleName = (
    savedDisplayName ||
    displayName ||
    fallbackName.split('@')[0] ||
    `${APP_NAME} user`
  ).trim()
  const initials = deriveInitials(visibleName, fallbackName)

  return (
    <div
      data-mol-id="profile-page"
      className={cm.cn(cm.stack(8), cm.maxW('2xl'), cm.sp('mx', 'auto'))}
    >
      <section
        className={cm.cn(
          cm.sp('p', 8),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.shadow('xl'),
          cm.shadowColor({ var: '--color-brand-gradient-from' }, 20),
          cm.gradientDirection('br'),
          cm.gradientFrom({ var: '--color-brand-gradient-from' }),
          cm.gradientVia({ var: '--color-brand-gradient-mid' }),
          cm.gradientTo({ var: '--color-brand-gradient-to' }),
        )}
      >
        <div
          className={cm.cn(
            cm.pointerEvents('none'),
            cm.position('absolute'),
            cm.offset('top', -24),
            cm.offset('right', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
        />
        <div
          className={cm.cn(
            cm.pointerEvents('none'),
            cm.position('absolute'),
            cm.offset('bottom', -24),
            cm.offset('left', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('cyan-300', 20),
            cm.blur('3xl'),
          )}
        />

        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 5 }),
            cm.position('relative'),
            cm.flexWrap('wrap'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(20),
              cm.h(20),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 20),
              cm.flexShrink(0),
            )}
          >
            {initials}
          </div>
          <div className={cm.cn(cm.flex1, cm.stack(1), cm.minW(0))}>
            <span
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 15),
                cm.backdropBlur('md'),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize({ px: 10 }),
                cm.fontWeight('extrabold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.25 }),
                cm.w('fit'),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(2),
                  cm.h(2),
                  cm.roundedFull,
                  cm.bgColor('emerald-300'),
                  cm.animation('pulse'),
                )}
              />
              {t('profile.online', {}, { defaultValue: 'Active now' })}
            </span>
            <h1
              data-mol-id="profile-name"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.letterSpacing('tight'),
                cm.fontWeight('extrabold'),
              )}
            >
              {visibleName}
            </h1>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 80))}>
              {fallbackName || t('profile.noEmail', {}, { defaultValue: 'No email on file' })}
            </p>
          </div>
          {!editing ? (
            <button
              type="button"
              data-mol-id="profile-edit"
              onClick={() => setEditing(true)}
              disabled={loading}
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('full'),
                cm.bgColor('surface'),
                cm.textColor({ var: '--color-brand-gradient-from' }),
                cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.flexShrink(0),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {t('nav.editProfile', {}, { defaultValue: 'Edit profile' })}
            </button>
          ) : (
            <button
              type="button"
              data-mol-id="profile-cancel"
              onClick={handleCancel}
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 20),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).bgColor('surface', 30),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.flexShrink(0),
              )}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
          )}
        </div>

        {editing ? (
          <form
            data-mol-id="profile-edit-form"
            onSubmit={(e) => {
              e.preventDefault()
              void handleSave()
            }}
            className={cm.cn(cm.stack(3), cm.sp('mt', 4), cm.position('relative'))}
          >
            <label className={cm.stack(1)}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('semibold'),
                  cm.textColor('white', 80),
                )}
              >
                {t('form.displayName', {}, { defaultValue: 'Display name' })}
              </span>
              <input
                type="text"
                data-mol-id="profile-display-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.w('full'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface', 15),
                  cm.backdropBlur('md'),
                  cm.textColor('white'),
                  cm.when({ part: 'placeholder' }).textColor('white', 60),
                  cm.outline('none'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 20),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('white', 40),
                )}
              />
            </label>
            <label className={cm.stack(1)}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('semibold'),
                  cm.textColor('white', 80),
                )}
              >
                {t('profile.field.jobTitle', {}, { defaultValue: 'Job title' })}
              </span>
              <input
                type="text"
                data-mol-id="profile-job-title"
                value={profile.jobTitle}
                onChange={(e) => setProfile({ ...profile, jobTitle: e.target.value })}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.w('full'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface', 15),
                  cm.backdropBlur('md'),
                  cm.textColor('white'),
                  cm.when({ part: 'placeholder' }).textColor('white', 60),
                  cm.outline('none'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 20),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('white', 40),
                )}
              />
            </label>
            <label className={cm.stack(1)}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('semibold'),
                  cm.textColor('white', 80),
                )}
              >
                {t('form.bio', {}, { defaultValue: 'Bio' })}
              </span>
              <textarea
                rows={3}
                data-mol-id="profile-bio"
                value={profile.bio}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.textSize('sm'),
                  cm.w('full'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface', 15),
                  cm.backdropBlur('md'),
                  cm.textColor('white'),
                  cm.when({ part: 'placeholder' }).textColor('white', 60),
                  cm.outline('none'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 20),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('white', 40),
                )}
              />
            </label>
            <button
              type="submit"
              data-mol-id="profile-save"
              disabled={!dirty || saving || !userId}
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('full'),
                cm.bgColor('surface'),
                cm.textColor({ var: '--color-brand-gradient-from' }),
                cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.w('fit'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {saving
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('common.saveProfile', {}, { defaultValue: 'Save profile' })}
            </button>
            {error ? (
              <p
                data-mol-id="profile-error"
                role="alert"
                className={cm.cn(cm.textSize('xs'), cm.textColor('red-200'))}
              >
                {error}
              </p>
            ) : null}
          </form>
        ) : (
          <>
            <p
              data-mol-id="profile-bio-display"
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 4),
                cm.position('relative'),
                cm.textColor('white', 85),
                cm.maxW('2xl'),
                cm.lineHeight('relaxed'),
              )}
            >
              {savedProfile.bio ||
                t(
                  'profile.bio.empty',
                  {},
                  { defaultValue: 'Add a bio to introduce yourself to your workspace.' },
                )}
            </p>
            {savedProfile.jobTitle ? (
              <p
                data-mol-id="profile-jobtitle-display"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mt', 2),
                  cm.position('relative'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('semibold'),
                  cm.textColor('white', 70),
                )}
              >
                {savedProfile.jobTitle}
              </p>
            ) : null}
            {saveStatus === 'saved' ? (
              <p
                data-mol-id="profile-saved"
                role="status"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mt', 2),
                  cm.position('relative'),
                  cm.textColor('emerald-200'),
                )}
              >
                {t('common.profileSavedPeriod', {}, { defaultValue: 'Profile saved.' })}
              </p>
            ) : null}
          </>
        )}
      </section>

      <section
        className={cm.cn(cm.grid({ cols: 1, gap: 'md' }), cm.when({ from: 'sm' }).gridColumns(3))}
      >
        <StatTile
          id="recordings"
          icon="movie"
          label={t('profile.stat.recordings', {}, { defaultValue: 'Recordings' })}
          value={recordings.length.toString()}
          accent="var(--color-brand-gradient-from)"
          tile={cm.cn(cm.bgColor('violet-50'), cm.textColor('violet-600'))}
        />
        <StatTile
          id="views"
          icon="visibility"
          label={t('profile.stat.views', {}, { defaultValue: 'Total views' })}
          value={totalViews.toLocaleString()}
          accent="var(--color-brand-gradient-to)"
          tile={cm.cn(cm.bgColor('cyan-50'), cm.textColor('cyan-600'))}
        />
        <StatTile
          id="public"
          icon="public"
          label={t('profile.stat.public', {}, { defaultValue: 'Public clips' })}
          value={recordings.filter((r) => r.visibility === 'public').length.toString()}
          accent="var(--color-emerald-500)"
          tile={cm.cn(cm.bgColor('success-light'), cm.textColor('success'))}
        />
      </section>

      <section className={cm.cn(cm.stack(3))}>
        <header className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('2xl'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('profile.featured.title', {}, { defaultValue: 'Featured recordings' })}
          </h2>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontWeight('semibold'),
            )}
          >
            {t('profile.featured.subtitle', {}, { defaultValue: 'From your library' })}
          </span>
        </header>
        {featuredCards.length === 0 ? (
          <p
            data-mol-id="profile-featured-empty"
            className={cm.cn(cm.textSize('sm'), cm.textMuted)}
          >
            {t(
              'profile.featured.empty',
              {},
              { defaultValue: 'No recordings yet — capture your first one to see it here.' },
            )}
          </p>
        ) : (
          <div
            data-mol-id="profile-featured"
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {featuredCards.map((rec) => (
              <RecordingCard key={rec.id} recording={rec} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function StatTile({
  id,
  icon,
  label,
  value,
  accent,
  tile,
}: {
  id: string
  icon: string
  label: string
  value: string
  accent: string
  tile: string
}) {
  const cm = getClassMap()
  return (
    <div
      data-mol-id={`profile-stat-${id}`}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 3 }),
        cm.sp('p', 5),
        cm.accentCard({ tone: 'custom' }),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
      )}
      style={{ ['--mol-accent' as string]: accent }}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.w(11),
          cm.h(11),
          cm.cornerRadius('xl'),
          cm.flexShrink(0),
          tile,
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>{icon}</span>
      </div>
      <div>
        <div className={cm.accentCardLabel({ tone: 'custom' })}>{label}</div>
        <div
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {value}
        </div>
      </div>
    </div>
  )
}
