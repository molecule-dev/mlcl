import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import type { UserProfile } from '@molecule/app-auth'
import { unwrapList, unwrapSingle } from '@molecule/app-http'
import { useHttpClient, useTranslation, useUser } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ProjectGrid } from '../components/ProjectTile.js'
import { SampleTable } from '../components/SampleTable.js'

interface ProjectRow {
  id: string
  name: string
  bpm: number
  time_signature: string
  cover_index: number
  duration_seconds: number
  track_count: number
  is_pinned?: boolean
  created_at?: string
  updatedAt?: string | null
  is_public?: boolean
}

interface SampleRow {
  id: string
  name: string
  pack: string
  bpm: number
  key: string
  duration_seconds: number
  category: string
  cover_index: number
  is_loop?: boolean
  user_id?: string | null
  is_public?: boolean
}

interface PreferencesRow {
  handle?: string
  bio?: string
  city?: string
}

type Translate = ReturnType<typeof useTranslation>['t']

function formatRelative(ts: string | null | undefined, t: Translate): string {
  if (!ts) return ''
  const then = new Date(ts).getTime()
  if (Number.isNaN(then)) return ''
  const diff = Math.max(0, Date.now() - then)
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1) return t('common.justNow', {}, { defaultValue: 'Just now' })
  if (minutes < 60)
    return t('common.minutesAgo', { count: minutes }, { defaultValue: '{{count}}m ago' })
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return t('common.hoursAgo', { count: hours }, { defaultValue: '{{count}}h ago' })
  const days = Math.floor(hours / 24)
  if (days === 1) return t('common.yesterday', {}, { defaultValue: 'Yesterday' })
  if (days < 7) return t('common.daysAgo', { count: days }, { defaultValue: '{{count}}d ago' })
  const weeks = Math.floor(days / 7)
  if (weeks < 5) return t('common.weeksAgo', { count: weeks }, { defaultValue: '{{count}}w ago' })
  return new Date(ts).toLocaleDateString()
}

function fmtCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return String(n)
}

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const user = useUser<UserProfile>()
  const http = useHttpClient()
  const [prefs, setPrefs] = useState<PreferencesRow>({})
  const [projects, setProjects] = useState<ProjectRow[]>([])
  const [samples, setSamples] = useState<SampleRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.allSettled([
      http.get<unknown>('/api/preferences'),
      http.get<unknown>('/api/projects'),
      http.get<unknown>('/api/samples'),
    ]).then((results) => {
      if (cancelled) return
      const [prefsRes, projRes, sampleRes] = results
      if (prefsRes.status === 'fulfilled') {
        setPrefs(unwrapSingle<PreferencesRow>(prefsRes.value.data) ?? {})
      }
      if (projRes.status === 'fulfilled') {
        setProjects(unwrapList<ProjectRow>(projRes.value.data))
      }
      if (sampleRes.status === 'fulfilled') {
        setSamples(unwrapList<SampleRow>(sampleRes.value.data))
      }
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [http])

  const u = user as (UserProfile & { username?: string; createdAt?: string }) | null
  const displayName =
    u?.name ?? u?.username ?? u?.email ?? t('profile.defaultName', {}, { defaultValue: 'Producer' })
  const handle =
    prefs.handle?.trim() || u?.username || (u?.email ? u.email.split('@')[0] : 'producer')
  const bio =
    prefs.bio?.trim() ||
    t(
      'profile.defaultBio',
      {},
      {
        defaultValue:
          'Crafting sounds in the studio. Your bio shows up here once you set it in Settings.',
      },
    )
  const ownedSamples = samples.filter((s) => s.user_id && s.user_id === u?.id)
  const publicSamples = samples.filter((s) => s.user_id && s.is_public)
  const joinedYear = u?.createdAt ? new Date(u.createdAt).getFullYear() : new Date().getFullYear()

  const totalDurationSec = projects.reduce((sum, p) => sum + (p.duration_seconds ?? 0), 0)
  const totalTracks = projects.reduce((sum, p) => sum + (p.track_count ?? 0), 0)

  return (
    <div
      className={cm.cn(
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.sp('px', 6),
        cm.sp('py', 8),
        cm.spaceBetween(10, 'vertical'),
      )}
    >
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.shadow('2xl'),
        )}
        style={{
          background: 'linear-gradient(135deg, #1e1b4b 0%, #4c1d95 50%, #ec4899 100%)',
          minHeight: '260px',
        }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.sp('p', 8),
            cm.when({ from: 'lg' }).sp('p', 10),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(12),
            cm.gap(6),
            cm.alignItems('end'),
            cm.minH({ px: 260 }),
          )}
        >
          <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(8))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 70),
              )}
            >
              {t('profile.eyebrow', {}, { defaultValue: 'Producer profile' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.05 }),
                cm.sp('mt', 2),
              )}
            >
              {displayName}
            </h1>
            <p
              className={cm.cn(
                cm.textSize({ px: 12 }),
                cm.textColor('white', 85),
                cm.fontFamily('mono'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mt', 1),
              )}
            >
              @{handle}
              {prefs.city ? ` · ${prefs.city}` : ''}
              {' · '}
              {t('profile.joined', { year: joinedYear }, { defaultValue: 'joined {{year}}' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.textColor('white', 85),
                cm.lineHeight('relaxed'),
                cm.maxW('xl'),
                cm.sp('mt', 4),
              )}
            >
              {bio}
            </p>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(3),
                cm.sp('mt', 5),
              )}
            >
              <Link
                to="/settings"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('full'),
                  cm.fontWeight('semibold'),
                  cm.textSize({ px: 14 }),
                  cm.bgColor('surface'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface', 90),
                  cm.transition('colors'),
                  cm.shadow('lg'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  edit
                </span>
                {t('nav.editProfile', {}, { defaultValue: 'Edit profile' })}
              </Link>
              <Link
                to="/projects"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('full'),
                  cm.fontWeight('semibold'),
                  cm.textSize({ px: 14 }),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 30),
                  cm.when({ on: 'hover' }).bgColor('surface', 10),
                  cm.transition('colors'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  folder
                </span>
                {t('nav.projects', {}, { defaultValue: 'Projects' })}
              </Link>
            </div>
          </div>
          <div
            className={cm.cn(
              cm.when({ from: 'lg' }).columnSpan(4),
              cm.display('grid'),
              cm.gridColumns(2),
              cm.gap(3),
            )}
          >
            <ProfileStat
              label={t('nav.projects', {}, { defaultValue: 'Projects' })}
              value={String(projects.length)}
            />
            <ProfileStat
              label={t('profile.stat.tracks', {}, { defaultValue: 'Tracks' })}
              value={String(totalTracks)}
            />
            <ProfileStat
              label={t('profile.stat.minutes', {}, { defaultValue: 'Minutes' })}
              value={fmtCount(Math.round(totalDurationSec / 60))}
            />
            <ProfileStat
              label={t('profile.stat.samples', {}, { defaultValue: 'Samples' })}
              value={String(ownedSamples.length)}
            />
          </div>
        </div>
      </section>

      <section>
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('end'),
            cm.justifyContent('between'),
            cm.sp('mb', 5),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('profile.publishedHeading', {}, { defaultValue: 'Your projects' })}
          </h2>
          <Link
            to="/projects"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('common.viewAll', {}, { defaultValue: 'View all' })}
          </Link>
        </div>
        {loading ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
            {t('profile.loadingProjects', {}, { defaultValue: 'Loading projects…' })}
          </p>
        ) : projects.length === 0 ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
            {t(
              'profile.noProjects',
              {},
              { defaultValue: 'No projects yet — create one to get started.' },
            )}
          </p>
        ) : (
          <ProjectGrid
            projects={projects.slice(0, 8).map((p) => ({
              ...p,
              last_edited: formatRelative(p.updatedAt ?? p.created_at, t),
            }))}
          />
        )}
      </section>

      <section>
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mb', 5),
          )}
        >
          {t('profile.samplesHeading', {}, { defaultValue: 'Your samples' })}
        </h2>
        {loading ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
            {t('profile.loadingSamples', {}, { defaultValue: 'Loading samples…' })}
          </p>
        ) : ownedSamples.length === 0 ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
            {t(
              'profile.noSamples',
              {},
              {
                defaultValue:
                  "You haven't saved any samples yet — visit the library and add some to your collection.",
              },
            )}
          </p>
        ) : (
          <SampleTable samples={ownedSamples.slice(0, 6)} />
        )}
      </section>

      {publicSamples.length > 0 && (
        <section>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.sp('mb', 5),
            )}
          >
            {t('profile.publicSamplesHeading', {}, { defaultValue: 'Shared with the community' })}
          </h2>
          <SampleTable samples={publicSamples.slice(0, 6)} />
        </section>
      )}
    </div>
  )
}

function ProfileStat({ label, value }: { label: string; value: string }) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.sp('px', 4),
        cm.sp('py', 3),
        cm.cornerRadius('xl'),
        cm.bgColor('surface', 12),
        cm.backdropBlur('md'),
      )}
    >
      <p
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('white', 70),
        )}
      >
        {label}
      </p>
      <p
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('extrabold'),
          cm.tabularNumbers,
          cm.textColor('white'),
          cm.sp('mt', 0.5),
        )}
      >
        {value}
      </p>
    </div>
  )
}
