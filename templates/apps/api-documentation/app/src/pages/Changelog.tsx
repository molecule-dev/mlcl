import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { unwrapList } from '../lib/unwrap.js'

type ChangeKind = 'added' | 'changed' | 'deprecated' | 'removed' | 'fixed'

interface ChangelogEntry {
  text: string
  // The seeded changelog rows store the change category as either
  // `kind` (newer rows) or `type` (legacy/CI seed). Tolerate both so a
  // pre-existing seed never renders as a blank tag.
  kind?: ChangeKind
  type?: ChangeKind
}

interface Release {
  version: string
  released_at: string
  entries: ChangelogEntry[]
}

const KIND_COLOR: Record<ChangeKind, string> = {
  get added() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 15),
      getClassMap().textColor('success'),
    )
  },
  get changed() {
    return getClassMap().cn(getClassMap().bgColor('info', 15), getClassMap().textColor('info'))
  },
  get deprecated() {
    return getClassMap().cn(
      getClassMap().bgColor('warning', 15),
      getClassMap().textColor('warning'),
    )
  },
  get removed() {
    return getClassMap().cn(getClassMap().bgColor('error', 15), getClassMap().textColor('error'))
  },
  get fixed() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary', 15),
      getClassMap().textColor('secondary'),
    )
  },
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function Changelog() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [releases, setReleases] = useState<Release[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/changelog')
      .then((res) => {
        if (!cancelled) setReleases(unwrapList<Release>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('changelog.loadError', {}, { defaultValue: 'Failed to load changelog.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('4xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <header>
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
          {t('changelog.eyebrow', {}, { defaultValue: 'RELEASE_NOTES' })}
        </p>
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('changelog.heading', {}, { defaultValue: 'Changelog' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t(
            'changelog.subheading',
            { appName: APP_NAME },
            { defaultValue: 'Versioned release notes for the {{appName}} API.' },
          )}
        </p>
        {!loading && !error && releases.length > 0 ? (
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
                'changelog.releasesCount',
                { count: releases.length },
                { defaultValue: '{{count}} releases' },
              )}
            </span>
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.bgColor('success-light', 15),
                cm.textColor('emerald-400'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.fontFamily('mono'),
              )}
            >
              {t(
                'changelog.latest',
                { version: releases[0]?.version ?? '0.0.0' },
                { defaultValue: 'latest v{{version}}' },
              )}
            </span>
          </div>
        ) : null}
      </header>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : releases.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('changelog.empty', {}, { defaultValue: 'No releases yet.' })}
        </p>
      ) : (
        <ol className={cm.cn(cm.spaceBetween(6, 'vertical'))}>
          {releases.map((r, idx) => (
            <li
              id={r.version}
              key={`${r.version}-${idx}`}
              className={cm.cn(cm.card(), cm.sp('p', 6))}
            >
              <header className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 4))}>
                <a
                  href={`#${r.version}`}
                  className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.fontFamily('mono'))}
                >
                  v{r.version}
                </a>
                <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {fmtDate(r.released_at)}
                </span>
              </header>
              <ul className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
                {r.entries.map((e, i) => {
                  const kind = (e.kind ?? e.type ?? 'changed') as ChangeKind
                  return (
                    <li key={i} className={cm.flex({ align: 'start', gap: 'sm' })}>
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.roundedFull,
                          cm.textTransform('uppercase'),
                          cm.flexShrink(0),
                          KIND_COLOR[kind],
                        )}
                      >
                        {kind}
                      </span>
                      <p className={cm.cn(cm.textSize('sm'))}>{e.text}</p>
                    </li>
                  )
                })}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
