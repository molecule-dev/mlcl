import { useEffect, useState } from 'react'

import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

const FOCUS_AREAS = [
  { key: 'engineering', defaultLabel: 'Engineering' },
  { key: 'design', defaultLabel: 'Design' },
  { key: 'product', defaultLabel: 'Product' },
  { key: 'data', defaultLabel: 'Data' },
  { key: 'gtm', defaultLabel: 'GTM / Sales' },
  { key: 'people', defaultLabel: 'People' },
] as const

interface RecruiterProfile {
  display_name?: string | null
  role?: string | null
  bio?: string | null
  focus?: Record<string, boolean> | null
  public_profile?: boolean | null
}

interface RecentHire {
  id: string
  initial: string
  name: string
  role: string
  started_at: string
}

interface AccountUser {
  name?: string | null
  email?: string | null
}

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const auth = useAuth<AccountUser>()
  const fallbackName = auth.user?.name ?? auth.user?.email ?? ''

  const [name, setName, fillName] = useForm({ defaultValues: { value: '' } }).asState('value')
  const [role, setRole, fillRole] = useForm({ defaultValues: { value: '' } }).asState('value')
  const [bio, setBio, fillBio] = useForm({ defaultValues: { value: '' } }).asState('value')
  const [focus, setFocus] = useState<Record<string, boolean>>({})
  const [publicProfile, setPublicProfile, fillPublicProfile] = useForm({
    defaultValues: { value: true },
  }).asState('value')
  const [recentHires, setRecentHires] = useState<RecentHire[] | null>(null)
  const [hiresError, setHiresError] = useState<string | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle')

  // Hydrate from API
  useEffect(() => {
    let cancelled = false
    http
      .get('/api/profile')
      .then((res) => {
        if (cancelled) return
        const p = unwrapSingle<RecruiterProfile>(res)
        if (p) {
          fillName(p.display_name ?? fallbackName)
          fillRole(p.role ?? '')
          fillBio(p.bio ?? '')
          setFocus(p.focus ?? {})
          fillPublicProfile(p.public_profile ?? true)
        } else if (fallbackName) {
          fillName(fallbackName)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProfileError(
            t('nav.couldNotLoadProfile', {}, { defaultValue: 'Could not load profile.' }),
          )
          if (fallbackName) fillName(fallbackName)
        }
      })
    http
      .get('/api/profile/recent-hires')
      .then((res) => {
        if (!cancelled) setRecentHires(unwrapList<RecentHire>(res))
      })
      .catch(() => {
        if (!cancelled)
          setHiresError(
            t('profile.recentError', {}, { defaultValue: 'Could not load recent placements.' }),
          )
      })
    return () => {
      cancelled = true
    }
  }, [http, t, fallbackName, fillName, fillRole, fillBio, fillPublicProfile])

  function toggle(key: string) {
    setFocus((f) => ({ ...f, [key]: !f[key] }))
    setSaveStatus('idle')
  }

  function handleSave() {
    if (saveStatus === 'saving') return
    setSaveStatus('saving')
    setSaveError(null)
    http
      .put('/api/profile', {
        display_name: name,
        role,
        bio,
        focus,
        public_profile: publicProfile,
      })
      .then(() => setSaveStatus('saved'))
      .catch(() => {
        setSaveStatus('idle')
        setSaveError(
          t('common.couldNotSaveProfile', {}, { defaultValue: 'Could not save profile.' }),
        )
      })
  }

  return (
    <div
      data-mol-id="page-profile"
      className={cm.cn(
        cm.sp('py', 8),
        cm.stack(8),
        cm.sp('px', 4),
        cm.when({ from: 'md' }).sp('px', 8),
      )}
    >
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('nav.yourAccount', {}, { defaultValue: 'Your account' })}
        </p>
        <h1
          className={cm.cn(
            cm.sp('mt', 2),
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('nav.profile', {}, { defaultValue: 'Profile' })}
        </h1>
        <p className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'profile.subheading',
            {},
            {
              defaultValue:
                'Show candidates who is reaching out. Tracks your hiring focus areas and recent placements.',
            },
          )}
        </p>
        {profileError ? (
          <p className={cm.cn(cm.sp('mt', 2), cm.textSize('sm'), cm.textColor('error'))}>
            {profileError}
          </p>
        ) : null}
      </header>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
        )}
      >
        <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
          <span
            className={cm.cn(
              cm.display('grid'),
              cm.h(24),
              cm.w(24),
              cm.placeItems('center'),
              cm.cornerRadius('full'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.textColor('on-primary'),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.shadow('md'),
              cm.shadowColor('primary', 20),
            )}
          >
            {(name || ' ').charAt(0).toUpperCase()}
          </span>
          <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('nav.identity', {}, { defaultValue: 'Identity' })}
            </p>
            <p
              className={cm.cn(
                cm.sp('mt', 1),
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {name || t('profile.unnamed', {}, { defaultValue: 'Unnamed recruiter' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {role}
            </p>
          </div>
        </div>

        <div
          className={cm.cn(
            cm.sp('mt', 6),
            cm.display('grid'),
            cm.gap(4),
            cm.when({ from: 'md' }).gridColumns(2),
          )}
        >
          <Field
            id="name"
            label={t('form.displayName', {}, { defaultValue: 'Display name' })}
            value={name}
            onChange={(v) => {
              setName(v)
              setSaveStatus('idle')
            }}
          />
          <Field
            id="role"
            label={t('form.role', {}, { defaultValue: 'Role' })}
            value={role}
            onChange={(v) => {
              setRole(v)
              setSaveStatus('idle')
            }}
          />
        </div>

        <div className={cm.cn(cm.sp('mt', 4), cm.flex({ direction: 'col', gap: 'sm' }))}>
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
            {t('form.bio', {}, { defaultValue: 'Bio' })}
          </label>
          <textarea
            id="bio"
            value={bio}
            onChange={(e) => {
              setBio(e.target.value)
              setSaveStatus('idle')
            }}
            rows={4}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.bgColor('surface-container-lowest'),
              cm.textColor('on-surface'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.outline('none'),
              cm.transition('all'),
              cm.resize('y'),
            )}
          />
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('profile.focusEyebrow', {}, { defaultValue: 'Hiring focus' })}
        </p>
        <h2
          className={cm.cn(
            cm.sp('mt', 1),
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('profile.focusHeading', {}, { defaultValue: 'Areas you recruit for' })}
        </h2>
        <div className={cm.cn(cm.sp('mt', 4), cm.flex({ wrap: 'wrap', gap: 'sm' }))}>
          {FOCUS_AREAS.map((area) => {
            const active = !!focus[area.key]
            return (
              <button
                key={area.key}
                type="button"
                onClick={() => toggle(area.key)}
                aria-pressed={active}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('xs'),
                  cm.cornerRadius('full'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('wide'),
                  cm.borderWidth(),
                  cm.transition('colors'),
                  active
                    ? cm.cn(
                        cm.borderColor('primary'),
                        cm.bgColor('primary', 10),
                        cm.textColor('primary'),
                      )
                    : cm.cn(
                        cm.borderColor('outline-variant', undefined, 30),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      ),
                )}
              >
                {t(`profile.focus.${area.key}`, {}, { defaultValue: area.defaultLabel })}
              </button>
            )
          })}
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('profile.recentEyebrow', {}, { defaultValue: 'Recent placements' })}
        </p>
        <h2
          className={cm.cn(
            cm.sp('mt', 1),
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('profile.recentHeading', {}, { defaultValue: 'Hires you closed' })}
        </h2>
        {hiresError ? (
          <p className={cm.cn(cm.sp('mt', 4), cm.textSize('sm'), cm.textColor('error'))}>
            {hiresError}
          </p>
        ) : recentHires === null ? (
          <p
            className={cm.cn(cm.sp('mt', 4), cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          >
            {t('profile.recentLoading', {}, { defaultValue: 'Loading recent placements…' })}
          </p>
        ) : recentHires.length === 0 ? (
          <p
            className={cm.cn(cm.sp('mt', 4), cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          >
            {t('profile.recentEmpty', {}, { defaultValue: 'No placements yet.' })}
          </p>
        ) : (
          <ul
            className={cm.cn(
              cm.sp('mt', 4),
              cm.divider('y'),
              cm.dividerColor('outline-variant', 20),
            )}
          >
            {recentHires.map((h) => (
              <li
                key={h.id}
                className={cm.cn(cm.sp('py', 3), cm.flex({ align: 'center', gap: 'sm' }))}
              >
                <span
                  className={cm.cn(
                    cm.display('grid'),
                    cm.h(10),
                    cm.w(10),
                    cm.placeItems('center'),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary'),
                    cm.fontWeight('bold'),
                  )}
                >
                  {h.initial}
                </span>
                <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {h.name}
                  </p>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {h.role}
                  </p>
                </div>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    cm.tabularNumbers,
                  )}
                >
                  {new Date(h.started_at).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
          cm.flex({ align: 'center', justify: 'between', gap: 'md', wrap: 'wrap' }),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('profile.publicLabel', {}, { defaultValue: 'Public profile' })}
          </p>
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'profile.publicHelp',
              {},
              {
                defaultValue:
                  'Allow candidates and applicants to see your name and role on job posts.',
              },
            )}
          </p>
        </div>
        <label
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.cursor('pointer'),
          )}
        >
          <input
            type="checkbox"
            checked={publicProfile}
            onChange={(e) => {
              setPublicProfile(e.target.checked)
              setSaveStatus('idle')
            }}
            className={cm.cn(cm.cornerRadius('default'), cm.accentColor('primary'))}
          />
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
            )}
          >
            {publicProfile
              ? t('profile.publicOn', {}, { defaultValue: 'Visible' })
              : t('profile.publicOff', {}, { defaultValue: 'Hidden' })}
          </span>
        </label>
      </section>

      <div
        className={cm.cn(
          cm.display('flex'),
          cm.justifyContent('end'),
          cm.alignItems('center'),
          cm.gap(3),
        )}
      >
        {saveError ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{saveError}</p>
        ) : saveStatus === 'saved' ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('success'))}>
            {t('common.savedPeriod', {}, { defaultValue: 'Saved.' })}
          </p>
        ) : null}
        <button
          type="button"
          data-mol-id="profile-save"
          disabled={saveStatus === 'saving'}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.shadow('md'),
            cm.shadowColor('primary', 20),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
          onClick={handleSave}
        >
          {saveStatus === 'saving'
            ? t('profile.saving', {}, { defaultValue: 'Saving\u2026' })
            : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
        </button>
      </div>
    </div>
  )
}

function Field({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
}) {
  const cm = getClassMap()
  return (
    <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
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
        data-mol-id={`profile-${id}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cm.cn(
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface-container-lowest'),
          cm.textColor('on-surface'),
          cm.when({ on: 'focus' }).borderColor('primary'),
          cm.when({ on: 'focus' }).ring(2),
          cm.when({ on: 'focus' }).ringColor('primary', 20),
          cm.outline('none'),
          cm.transition('all'),
        )}
      />
    </div>
  )
}

export default Profile
