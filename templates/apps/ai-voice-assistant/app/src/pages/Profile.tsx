import { useEffect, useRef, useState } from 'react'

import { track } from '@molecule/app-analytics'
import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Switch } from '@molecule/app-ui-react'

interface ProfileUser extends UserProfile {
  name?: string
}

function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<ProfileUser>()

  const [displayName, setDisplayName, fillDisplayName] = useForm({
    defaultValues: { value: user?.name ?? '' },
    resetKey: JSON.stringify([user?.id]),
  }).asState('value')
  const [email, setEmail, fillEmail] = useForm({
    defaultValues: { value: user?.email ?? '' },
    resetKey: JSON.stringify([user?.id]),
  }).asState('value')
  const [handle, setHandle, fillHandle] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([user?.id]),
  }).asState('value')
  const [bio, setBio, fillBio] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([user?.id]),
  }).asState('value')
  const [publicProfile, setPublicProfile, fillPublicProfile] = useForm({
    defaultValues: { value: true },
    resetKey: JSON.stringify([user?.id]),
  }).asState('value')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [avatarPromptOpen, setAvatarPromptOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const hydratedRef = useRef(false)
  // Per-field dirty tracking so the async hydrate (below) cannot
  // overwrite a value the user has already typed/toggled. Without this,
  // a slow GET /users/:id that resolves AFTER the user fills an input
  // would silently clobber their input back to the server's value
  // (race observed in the full e2e run, where the form is filled
  // immediately after navigation before hydrate finishes).
  const dirty = useRef({
    displayName: false,
    email: false,
    handle: false,
    bio: false,
    publicProfile: false,
    avatarUrl: false,
  })

  // Hydrate the editable extras (handle/bio/publicProfile/avatar) from the
  // server-side GET /profile channel — the platform user resource NEVER
  // returns `oauthData` on reads, so reading the extras off /users/:id (the
  // old approach) silently reset them on every reload. Without this load
  // the extras only live in local UI state and disappear on reload.
  useEffect(() => {
    let cancelled = false
    if (!user?.id || hydratedRef.current) return
    void (async () => {
      try {
        const res = await http.get<{
          props?: { name?: string; email?: string }
        }>(`/users/${user.id}`)
        const extrasRes = await http.get<{
          handle?: string
          bio?: string
          publicProfile?: boolean
          avatarUrl?: string | null
        }>('/profile')
        if (cancelled) return
        const props = res.data?.props
        if (!dirty.current.displayName) fillDisplayName(props?.name ?? user.name ?? '')
        if (!dirty.current.email) fillEmail(props?.email ?? user.email ?? '')
        if (!dirty.current.handle) fillHandle(extrasRes.data?.handle ?? '')
        if (!dirty.current.bio) fillBio(extrasRes.data?.bio ?? '')
        if (!dirty.current.publicProfile) {
          fillPublicProfile(extrasRes.data?.publicProfile ?? true)
        }
        if (!dirty.current.avatarUrl) setAvatarUrl(extrasRes.data?.avatarUrl ?? null)
        hydratedRef.current = true
      } catch (_error) {
        // Ignore — UI falls back to whatever is on the auth session state.
      }
    })()
    return () => {
      cancelled = true
    }
  }, [
    http,
    user?.id,
    user?.name,
    user?.email,
    fillDisplayName,
    fillEmail,
    fillHandle,
    fillBio,
    fillPublicProfile,
  ])

  const initials = (() => {
    const base = (displayName || user?.email || '').trim()
    if (!base) return 'P'
    const parts = base.split(/[\s@]+/).filter(Boolean)
    if (parts.length === 0) return 'P'
    if (parts.length === 1) return (parts[0] ?? '').slice(0, 2).toUpperCase()
    return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase()
  })()

  const inputClass = cm.cn(
    cm.w('full'),
    cm.sp('px', 4),
    cm.sp('py', 3),
    cm.cornerRadius('xl'),
    cm.bgColor('surface-secondary'),
    cm.borderWidth(),
    cm.borderColor('border'),
    cm.textColor('foreground'),
    cm.when({ part: 'placeholder' }).textColor('foreground-tertiary'),
    cm.when({ on: 'focus' }).borderColor('primary'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringColor('primary', 30),
    cm.outline('none'),
  )
  const labelText = cm.cn(
    cm.textSize('xs'),
    cm.fontWeight('semibold'),
    cm.textMuted,
    cm.textTransform('uppercase'),
    cm.letterSpacing('widest'),
  )

  function handlePickAvatar() {
    setAvatarPromptOpen(true)
    fileInputRef.current?.click()
  }

  function handleAvatarFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    // Reject anything bigger than ~1.5MB — base64 inflates by ~33% and
    // jsonb gets unwieldy past a couple MB. Real production would route
    // through an uploads bond (S3/etc.); keep this simple-and-honest.
    const MAX_BYTES = 1_500_000
    if (file.size > MAX_BYTES) {
      setError(
        t('profile.avatarTooLarge', {}, { defaultValue: 'Pick a smaller image (under 1.5MB).' }),
      )
      return
    }
    // Read as a data URL so the avatar survives reload — a blob: URL is
    // session-scoped and dies the moment the page navigates, which made
    // the "Change" button look like it worked but quietly forgot the
    // pick on every reload.
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '')
      if (dataUrl) {
        dirty.current.avatarUrl = true
        setAvatarUrl(dataUrl)
        setAvatarPromptOpen(false)
        setSavedAt(null)
      }
    }
    reader.onerror = () => {
      setError(t('profile.avatarReadError', {}, { defaultValue: 'Could not read that image.' }))
    }
    reader.readAsDataURL(file)
  }

  async function handleSave() {
    if (saving || !user?.id) return
    setSaving(true)
    setError(null)
    try {
      // Identity (name/email) goes through the platform's own PATCH
      // /users/:id route. The extras (handle/bio/publicProfile/avatar)
      // go through the server-side PATCH /profile channel, which merges
      // them into `users.oauthData.profile` ON THE SERVER — the client
      // must never send a whole `oauthData` object, because GET
      // /users/:id does not return `oauthData` and a client-side
      // read-modify-write would silently wipe sibling keys (it clobbered
      // the /preferences `voicePreferences` slice once).
      await http.patch(`/users/${user.id}`, {
        name: displayName,
        email: email.trim(),
      })
      await http.patch('/profile', {
        handle: handle.trim(),
        bio: bio.trim(),
        publicProfile,
        avatarUrl: avatarUrl ?? undefined,
      })
      setSavedAt(new Date())
      // Domain event: public identity committed.
      track({ name: 'profile.updated', properties: { userId: user.id } })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('common.couldNotSaveProfile', {}, { defaultValue: 'Could not save profile.' }),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('foreground'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.sp('px', 6),
          cm.sp('py', 6),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('border'),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.textMuted,
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontWeight('semibold'),
          )}
        >
          {t('profile.eyebrow', {}, { defaultValue: 'Public identity' })}
        </span>
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('nav.profile', {}, { defaultValue: 'Profile' })}
        </h1>
      </header>

      <div
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.stack(6),
          cm.sp('px', 6),
          cm.sp('py', 8),
          cm.mxAuto,
          cm.w('full'),
          cm.maxW({ px: 760 }),
        )}
      >
        <section
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'lg' }),
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('border'),
          )}
        >
          <div className={cm.cn(cm.position('relative'))}>
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName || (user?.email ?? '')}
                className={cm.cn(cm.roundedFull, cm.h(24), cm.w(24), cm.objectFit('cover'))}
                style={{
                  boxShadow:
                    '0 0 30px color-mix(in srgb, var(--mol-color-primary) 45%, transparent)',
                }}
              />
            ) : (
              <div
                className={cm.cn(
                  cm.roundedFull,
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.fontWeight('bold'),
                  cm.h(24),
                  cm.w(24),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('secondary'),
                  cm.textColor('white'),
                  cm.textSize('2xl'),
                )}
                style={{
                  boxShadow:
                    '0 0 30px color-mix(in srgb, var(--mol-color-primary) 45%, transparent)',
                }}
                aria-hidden="true"
              >
                {initials}
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className={cm.srOnly}
              onChange={handleAvatarFile}
            />
            <button
              type="button"
              onClick={handlePickAvatar}
              aria-expanded={avatarPromptOpen}
              className={cm.cn(
                cm.roundedFull,
                cm.flex({ align: 'center', justify: 'center' }),
                cm.fontWeight('semibold'),
                cm.textSize('xs'),
                cm.position('absolute'),
                cm.offset('bottom', -2),
                cm.offset('left', '1/2'),
                cm.translateX('-1/2'),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.textColor('foreground'),
                cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                cm.transition('colors'),
              )}
            >
              {avatarPromptOpen
                ? t('profile.changing', {}, { defaultValue: 'Pick a file…' })
                : t('profile.change', {}, { defaultValue: 'Change' })}
            </button>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col' }))}>
            <span className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
              {displayName || '—'}
            </span>
            <span className={cm.cn(cm.textMuted, cm.textSize('sm'))}>
              @{handle || t('profile.unsetHandle', {}, { defaultValue: 'unset' })}
            </span>
            <span className={cm.cn(cm.textSubtle, cm.textSize('xs'), cm.sp('mt', 1))}>
              {email || user?.email || ''}
            </span>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('border'),
          )}
        >
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 4))}>
            {t('profile.basics', {}, { defaultValue: 'Basics' })}
          </h2>
          <div className={cm.cn(cm.flex({ direction: 'col' }), cm.stack(4))}>
            <label className={cm.cn(cm.flex({ direction: 'col' }), cm.stack(2))}>
              <span className={labelText}>
                {t('form.displayName', {}, { defaultValue: 'Display name' })}
              </span>
              <input
                value={displayName}
                onChange={(e) => {
                  dirty.current.displayName = true
                  setDisplayName(e.target.value)
                }}
                className={inputClass}
              />
            </label>
            <label className={cm.cn(cm.flex({ direction: 'col' }), cm.stack(2))}>
              <span className={labelText}>{t('form.email', {}, { defaultValue: 'Email' })}</span>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  dirty.current.email = true
                  setEmail(e.target.value)
                }}
                className={inputClass}
              />
            </label>
            <label className={cm.cn(cm.flex({ direction: 'col' }), cm.stack(2))}>
              <span className={labelText}>
                {t('profile.handle', {}, { defaultValue: 'Handle' })}
              </span>
              <input
                value={handle}
                onChange={(e) => {
                  dirty.current.handle = true
                  setHandle(e.target.value)
                }}
                className={inputClass}
              />
            </label>
            <label className={cm.cn(cm.flex({ direction: 'col' }), cm.stack(2))}>
              <span className={labelText}>{t('form.bio', {}, { defaultValue: 'Bio' })}</span>
              <textarea
                value={bio}
                onChange={(e) => {
                  dirty.current.bio = true
                  setBio(e.target.value)
                }}
                rows={4}
                className={inputClass}
              />
            </label>
            <label className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 'md' }))}>
              <span className={cm.cn(cm.flex({ direction: 'col' }))}>
                <span className={cm.cn(cm.fontWeight('semibold'), cm.textSize('sm'))}>
                  {t('profile.publicProfile', {}, { defaultValue: 'Public profile' })}
                </span>
                <span className={cm.cn(cm.textMuted, cm.textSize('xs'))}>
                  {t(
                    'profile.publicDescription',
                    {},
                    { defaultValue: 'Make your name and bio visible to teammates.' },
                  )}
                </span>
              </span>
              {/* Shared a11y Switch — role=switch, aria-checked, 40×40
                  touch hit-area; name comes from the visible row text
                  context, so an explicit aria-label keeps it stable. */}
              <Switch
                checked={publicProfile}
                onChange={(e) => {
                  dirty.current.publicProfile = true
                  setPublicProfile((e.target as HTMLInputElement).checked)
                }}
                aria-label={t('profile.publicProfile', {}, { defaultValue: 'Public profile' })}
              />
            </label>
          </div>
        </section>

        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving || !user?.id}
          className={cm.cn(
            cm.roundedFull,
            cm.fontWeight('bold'),
            cm.sp('py', 3),
            cm.textSize('base'),
            cm.alignSelf('start'),
            cm.sp('px', 8),
            cm.gradientDirection('r'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
            cm.textColor('white'),
            cm.shadow('lg'),
            cm.shadowColor('primary', 30),
            cm.when({ on: 'hover' }).opacity(90),
            cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
            cm.transition('all'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          {saving
            ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
            : t('common.saveProfile', {}, { defaultValue: 'Save profile' })}
        </button>
        {savedAt ? (
          <p role="status" className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
            {t(
              'common.savedAt',
              { time: savedAt.toLocaleTimeString() },
              { defaultValue: 'Saved at {{time}}' },
            )}
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('p', 3),
              cm.cornerRadius('xl'),
              cm.bgColor('error', 15),
              cm.textColor('error'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 30),
            )}
          >
            {error}
          </p>
        ) : null}
      </div>
    </div>
  )
}

export default Profile
export { Profile, Profile as ProfilePage }
