/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useRef, useState } from 'react'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapSingle } from '../lib/unwrap.js'

interface ProfileForm {
  name: string
  headline: string
  location: string
  skills: string
  bio: string
  willing_to_relocate: boolean
}

interface UserProfileRow {
  user_id: string
  headline: string | null
  bio: string | null
  resume_url: string | null
  skills: string[] | null
  location: string | null
  willing_to_relocate: boolean | null
}

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<UserProfile>()
  const http = useHttpClient()
  const initial = ((user?.name || user?.email || '?') as string).slice(0, 1).toUpperCase()
  const userId = (user?.id as string | undefined) ?? ''

  const [form, setForm, fillForm] = useForm<ProfileForm>({
    defaultValues: {
      name: (user?.name as string) || '',
      headline: '',
      location: '',
      skills: '',
      bio: '',
      willing_to_relocate: false,
    } as ProfileForm,
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resumeUrl, setResumeUrl] = useState<string | null>(null)
  const [resumeUploading, setResumeUploading] = useState(false)
  const [resumeError, setResumeError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const initialized = useRef(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/user-profiles/me')
      .then((res) => {
        if (cancelled) return
        const profile = unwrapSingle<UserProfileRow>(res)
        fillForm((f) => ({
          ...f,
          headline: profile?.headline ?? '',
          location: profile?.location ?? '',
          bio: profile?.bio ?? '',
          skills: Array.isArray(profile?.skills) ? profile.skills.join(', ') : '',
          willing_to_relocate: !!profile?.willing_to_relocate,
        }))
        setResumeUrl(profile?.resume_url ?? null)
        initialized.current = true
      })
      .catch(() => {
        if (!cancelled) initialized.current = true
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, fillForm])

  function update<K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) {
    setForm((f) => ({ ...f, [key]: value }))
    setSaved(false)
    setError(null)
  }

  async function handleResumeUpload(file: File) {
    setResumeError(null)
    setResumeUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      // Use fetch directly so we don't fight the http client's JSON
      // content-type defaults; the server route is at /api/uploads/resume.
      const res = await fetch('/api/uploads/resume', {
        method: 'POST',
        credentials: 'include',
        body: fd,
      })
      if (!res.ok) {
        let message = `Upload failed (${res.status})`
        try {
          const body = (await res.json()) as { error?: string }
          if (body?.error) message = body.error
        } catch (_error) {
          // body wasn't JSON; ignore and use the status-based message
        }
        throw new Error(message)
      }
      const body = (await res.json()) as { url?: string }
      if (!body?.url) throw new Error('Server did not return an upload URL.')
      setResumeUrl(body.url)
    } catch (err) {
      setResumeError(err instanceof Error ? err.message : 'Could not upload resume.')
    } finally {
      setResumeUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function handleResumeRemove() {
    setResumeError(null)
    try {
      await http.put('/api/user-profiles/me', { resume_url: null })
      setResumeUrl(null)
    } catch (err) {
      setResumeError(err instanceof Error ? err.message : 'Could not remove resume.')
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setSaved(false)
    setError(null)
    try {
      const skills = form.skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      await http.put('/api/user-profiles/me', {
        headline: form.headline || null,
        bio: form.bio || null,
        location: form.location || null,
        willing_to_relocate: form.willing_to_relocate,
        skills,
      })
      if (userId && form.name && form.name !== (user?.name as string)) {
        await http.patch(`/api/users/${userId}`, { name: form.name })
      }
      setSaved(true)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save'
      setError(
        t('profile.saveError', {}, { defaultValue: 'Could not save profile: {{message}}' }).replace(
          '{{message}}',
          message,
        ),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('5xl'), cm.mxAuto, cm.stack(8))}>
      <header
        className={cm.cn(
          cm.sp('p', 8),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('secondary'),
          cm.textColor('white'),
          cm.shadow('md'),
          cm.shadowColor('primary', 20),
        )}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('top', -20),
            cm.h(64),
            cm.w(64),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -12),
            cm.offset('bottom', -16),
            cm.h(48),
            cm.w(48),
            cm.cornerRadius('full'),
            cm.bgColor('success', 30),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.flex({ align: 'center', gap: 'lg' }),
          )}
        >
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.display('grid'),
              cm.h(20),
              cm.w(20),
              cm.flexShrink(0),
              cm.placeItems('center'),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 20),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
            )}
          >
            {initial}
          </span>
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 70),
              )}
            >
              {t('profile.eyebrow', {}, { defaultValue: 'Seeker profile' })}
            </p>
            <h1
              className={cm.cn(
                cm.sp('mt', 1),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {form.name ||
                (user?.email as string) ||
                t('profile.headingFallback', {}, { defaultValue: 'Your profile' })}
            </h1>
            <p
              className={cm.cn(
                cm.sp('mt', 2),
                cm.textSize('base'),
                cm.fontWeight('medium'),
                cm.textColor('white', 85),
              )}
            >
              {form.headline ||
                t(
                  'profile.subheading',
                  {},
                  {
                    defaultValue:
                      'Tell employers what you\u2019re looking for, what you\u2019ve shipped, and where you want to go next.',
                  },
                )}
            </p>
          </div>
        </div>
      </header>

      {saved ? (
        <p
          role="status"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('xl'),
            cm.bgColor('success', 10),
            cm.textColor('success'),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
          )}
        >
          {t('profile.savedNotice', {}, { defaultValue: 'Profile updated.' })}
        </p>
      ) : null}

      {error ? (
        <p
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('xl'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
          )}
        >
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('profile.loading', {}, { defaultValue: 'Loading\u2026' })}
        </p>
      ) : (
        <form
          onSubmit={handleSubmit}
          className={cm.cn(
            cm.sp('p', 8),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('sm'),
            cm.stack(6),
          )}
        >
          <ProfileField
            id="name"
            label={t('form.displayName', {}, { defaultValue: 'Display name' })}
            placeholder={t('settings.displayNamePlaceholder', {}, { defaultValue: 'Maya Chen' })}
            value={form.name}
            onChange={(v) => update('name', v)}
          />
          <ProfileField
            id="headline"
            label={t('profile.headlineLabel', {}, { defaultValue: 'Headline' })}
            placeholder={t(
              'profile.headlinePlaceholder',
              {},
              { defaultValue: 'Senior Full-stack Engineer \u2014 React, Node, Postgres' },
            )}
            value={form.headline}
            onChange={(v) => update('headline', v)}
          />
          <ProfileField
            id="location"
            label={t('form.location', {}, { defaultValue: 'Location' })}
            placeholder={t(
              'profile.locationPlaceholder',
              {},
              { defaultValue: 'San Francisco, CA \u2014 open to remote' },
            )}
            value={form.location}
            onChange={(v) => update('location', v)}
          />
          <ProfileField
            id="skills"
            label={t('profile.skillsLabel', {}, { defaultValue: 'Skills (comma separated)' })}
            placeholder="React, TypeScript, Postgres, Kubernetes"
            value={form.skills}
            onChange={(v) => update('skills', v)}
          />
          <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(2))}>
            <label
              htmlFor="bio"
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('form.summary', {}, { defaultValue: 'Summary' })}
            </label>
            <textarea
              id="bio"
              value={form.bio}
              onChange={(e) => update('bio', e.target.value)}
              rows={6}
              placeholder={t(
                'profile.summaryPlaceholder',
                {},
                {
                  defaultValue:
                    'A few sentences on what you\u2019ve shipped, what you\u2019re great at, what you\u2019d want to work on next.',
                },
              )}
              className={cm.cn(
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.bgColor('surface-container-lowest'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                cm.outline('none'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
              )}
            />
          </div>
          <label className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.cursor('pointer'))}>
            <input
              id="willing_to_relocate"
              type="checkbox"
              checked={form.willing_to_relocate}
              onChange={(e) => update('willing_to_relocate', e.target.checked)}
              className={cm.cn(
                cm.h(4),
                cm.w(4),
                cm.cornerRadius('default'),
                cm.borderColor('outline-variant', undefined, 40),
                cm.textColor('primary'),
                cm.when({ on: 'focus' }).ringColor('primary', 30),
              )}
            />
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface'),
              )}
            >
              {t('profile.willingToRelocate', {}, { defaultValue: 'Open to relocation' })}
            </span>
          </label>

          <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(2))}>
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('common.resume', {}, { defaultValue: 'Resume' })}
            </span>
            <div
              className={cm.cn(
                cm.sp('p', 4),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.gap(3),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderStyle('dashed'),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('surface-container-lowest'),
                cm.when({ from: 'sm' }).flexDirection('row'),
                cm.when({ from: 'sm' }).alignItems('center'),
                cm.when({ from: 'sm' }).justifyContent('between'),
              )}
            >
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(3),
                  cm.textSize('sm'),
                  cm.textColor('on-surface'),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize('2xl'),
                    resumeUrl ? cm.textColor('success') : cm.textColor('on-surface-variant'),
                  )}
                >
                  {resumeUrl ? 'description' : 'upload_file'}
                </span>
                <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'))}>
                  <span className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
                    {resumeUrl
                      ? t('profile.resumeAttached', {}, { defaultValue: 'Resume on file' })
                      : t('profile.resumeNone', {}, { defaultValue: 'No resume uploaded yet' })}
                  </span>
                  {resumeUrl ? (
                    <a
                      href={resumeUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('medium'),
                        cm.textColor('primary'),
                        cm.textDecoration('underline'),
                        cm.textTruncate,
                        cm.maxW({ rem: 18 }),
                      )}
                    >
                      {resumeUrl}
                    </a>
                  ) : (
                    <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(
                        'profile.resumeHint',
                        {},
                        { defaultValue: 'PDF, Word, or plain text. Up to 10 MB.' },
                      )}
                    </span>
                  )}
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.flexWrap('wrap'),
                  cm.alignItems('center'),
                  cm.gap(2),
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.txt,.md,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
                  className={cm.cn(cm.display('hidden'))}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) handleResumeUpload(file)
                  }}
                  data-testid="resume-file-input"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={resumeUploading}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('bold'),
                    cm.textSize('xs'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                >
                  {resumeUploading
                    ? t('profile.resumeUploading', {}, { defaultValue: 'Uploading\u2026' })
                    : resumeUrl
                      ? t('profile.resumeReplace', {}, { defaultValue: 'Replace resume' })
                      : t('profile.resumeUpload', {}, { defaultValue: 'Upload resume' })}
                </button>
                {resumeUrl ? (
                  <button
                    type="button"
                    onClick={handleResumeRemove}
                    disabled={resumeUploading}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.fontWeight('bold'),
                      cm.textSize('xs'),
                      cm.cornerRadius('xl'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 30),
                      cm.textColor('on-surface'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                  >
                    {t('common.remove', {}, { defaultValue: 'Remove' })}
                  </button>
                ) : null}
              </div>
            </div>
            {resumeError ? (
              <p
                role="alert"
                className={cm.cn(cm.textSize('xs'), cm.fontWeight('medium'), cm.textColor('error'))}
              >
                {resumeError}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={saving}
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.alignSelf('start'),
              cm.cornerRadius('xl'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.shadow('md'),
              cm.shadowColor('primary', 20),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            {saving
              ? t('profile.saving', {}, { defaultValue: 'Saving\u2026' })
              : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
          </button>
        </form>
      )}
    </div>
  )
}

function ProfileField({
  id,
  label,
  placeholder,
  value,
  onChange,
}: {
  id: string
  label: string
  placeholder?: string
  value: string
  onChange: (v: string) => void
}) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(2))}>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cm.cn(
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface-container-lowest'),
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.textColor('on-surface'),
          cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
          cm.outline('none'),
          cm.when({ on: 'focus' }).borderColor('primary'),
          cm.when({ on: 'focus' }).ring(2),
          cm.when({ on: 'focus' }).ringColor('primary', 20),
        )}
      />
    </div>
  )
}
