import { useEffect, useState } from 'react'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, SURFACE_PANEL } from '../branding.js'
import { MetricStatCard } from '../components/MetricStatCard.js'
import { fmtRelative } from '../lib/format.js'

const PANEL_BORDER = 'var(--color-border)'

interface CountRow {
  id: string
}

interface HistoryRow {
  id: string
  method?: string
  url?: string
  status_code?: number
  created_at?: string
}

function deriveDisplayName(user: (UserProfile & { email?: string }) | null): string {
  if (!user) return ''
  const cast = user as { name?: string; firstName?: string; lastName?: string; email?: string }
  if (cast.name) return cast.name
  if (cast.firstName || cast.lastName) {
    return [cast.firstName, cast.lastName].filter(Boolean).join(' ').trim()
  }
  return cast.email ?? ''
}

function deriveHandle(user: (UserProfile & { email?: string }) | null): string {
  if (!user) return ''
  const email = (user as { email?: string }).email
  if (!email) return ''
  return email.split('@')[0] ?? ''
}

function deriveInitial(name: string, fallback: string): string {
  const seed = (name || fallback).trim()
  return seed.length > 0 ? seed.charAt(0).toUpperCase() : '?'
}

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<UserProfile & { email?: string; createdAt?: string }>()
  const [collectionCount, setCollectionCount] = useState<number | null>(null)
  const [requestCount, setRequestCount] = useState<number | null>(null)
  const [monitorCount, setMonitorCount] = useState<number | null>(null)
  const [recentHistory, setRecentHistory] = useState<HistoryRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      http.get<CountRow[]>('/api/collections').catch(() => ({ data: [] as CountRow[] })),
      http.get<CountRow[]>('/api/requests').catch(() => ({ data: [] as CountRow[] })),
      http.get<CountRow[]>('/api/monitors').catch(() => ({ data: [] as CountRow[] })),
      http.get<HistoryRow[]>('/api/history?limit=8').catch(() => ({ data: [] as HistoryRow[] })),
    ])
      .then(([cols, reqs, mons, hist]) => {
        if (cancelled) return
        setCollectionCount(Array.isArray(cols.data) ? cols.data.length : 0)
        setRequestCount(Array.isArray(reqs.data) ? reqs.data.length : 0)
        setMonitorCount(Array.isArray(mons.data) ? mons.data.length : 0)
        setRecentHistory(Array.isArray(hist.data) ? hist.data : [])
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(
          err instanceof Error
            ? err.message
            : t('nav.couldNotLoadProfile', {}, { defaultValue: 'Could not load profile.' }),
        )
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const displayName = deriveDisplayName(user ?? null)
  const handle = deriveHandle(user ?? null)
  const initial = deriveInitial(displayName, handle)
  const joined = (user as { createdAt?: string } | null)?.createdAt ?? null

  return (
    <div className={cm.cn(cm.sp('p', 6))}>
      {/* Hero */}
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.sp('p', 8),
          cm.sp('mb', 8),
        )}
        style={{
          backgroundImage:
            'linear-gradient(135deg, color-mix(in srgb, var(--color-success) 30%, transparent), color-mix(in srgb, var(--color-method-patch) 18%, transparent))',
          backgroundColor: SURFACE_PANEL,
          border: `1px solid ${PANEL_BORDER}`,
        }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.h(72),
            cm.w(72),
            cm.cornerRadius('full'),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
          style={{ backgroundColor: 'color-mix(in srgb, var(--color-success) 30%, transparent)' }}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.display('flex'),
            cm.flexWrap('wrap'),
            cm.alignItems('center'),
            cm.gap(6),
          )}
        >
          <div
            className={cm.cn(
              cm.h(24),
              cm.w(24),
              cm.cornerRadius('full'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.fontWeight('extrabold'),
              cm.textSize('5xl'),
              cm.letterSpacing('tighter'),
              cm.flexShrink(0),
            )}
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-text) 10%, transparent)',
              color: 'var(--color-text)',
              border: '2px solid color-mix(in srgb, var(--color-text) 20%, transparent)',
            }}
            aria-hidden="true"
          >
            {initial}
          </div>
          <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
            {handle ? (
              <p
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.sp('mb', 2),
                )}
                style={{ color: 'var(--color-primary)' }}
              >
                {t('profile.eyebrow', { handle }, { defaultValue: '@{{handle}}' })}
              </p>
            ) : null}
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
              style={{ color: 'var(--color-text)' }}
            >
              {displayName ||
                t('profile.signedOut', {}, { defaultValue: 'Sign in to view your profile' })}
            </h1>
            {joined ? (
              <p
                className={cm.cn(cm.sp('mt', 1), cm.fontFamily('mono'), cm.textSize('sm'))}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {t(
                  'profile.joined',
                  { when: fmtRelative(joined) },
                  { defaultValue: 'joined {{when}}' },
                )}
              </p>
            ) : null}
            <p
              className={cm.cn(cm.sp('mt', 3), cm.maxW('2xl'), cm.textSize('sm'))}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t(
                'profile.bio',
                { app: APP_NAME },
                {
                  defaultValue:
                    'Your personal {{app}} workspace — pin collections, share environments, and monitor the APIs that ship product.',
                },
              )}
            </p>
          </div>
        </div>
      </section>

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gap(4),
          cm.gridColumns(2),
          cm.when({ from: 'md' }).gridColumns(3),
          cm.sp('mb', 8),
        )}
      >
        <MetricStatCard
          eyebrow={t('profile.metric.collections', {}, { defaultValue: 'Collections' })}
          value={collectionCount === null ? '—' : String(collectionCount)}
          icon="folder"
          tone="primary"
        />
        <MetricStatCard
          eyebrow={t('profile.metric.requests', {}, { defaultValue: 'Saved requests' })}
          value={requestCount === null ? '—' : String(requestCount)}
          icon="route"
          tone="info"
        />
        <MetricStatCard
          eyebrow={t('profile.metric.monitors', {}, { defaultValue: 'Monitors' })}
          value={monitorCount === null ? '—' : String(monitorCount)}
          icon="monitor_heart"
          tone="accent"
        />
      </section>

      {/* Recent activity (real history rows) */}
      <section
        className={cm.cn(cm.cornerRadius('2xl'), cm.overflow('hidden'))}
        style={{ backgroundColor: SURFACE_PANEL, border: `1px solid ${PANEL_BORDER}` }}
      >
        <header
          className={cm.cn(cm.sp('px', 5), cm.sp('py', 4), cm.borderWidth(undefined, 'bottom'))}
          style={{ borderColor: PANEL_BORDER }}
        >
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
            style={{ color: 'var(--color-text)' }}
          >
            {t('nav.recentActivity', {}, { defaultValue: 'Recent activity' })}
          </h2>
        </header>
        {recentHistory === null ? (
          <p
            className={cm.cn(cm.sp('px', 5), cm.sp('py', 6), cm.textSize('sm'))}
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {t('nav.loadingActivity', {}, { defaultValue: 'Loading activity…' })}
          </p>
        ) : error ? (
          <p
            className={cm.cn(cm.sp('px', 5), cm.sp('py', 6), cm.textSize('sm'))}
            style={{ color: 'var(--color-error)' }}
          >
            {error}
          </p>
        ) : recentHistory.length === 0 ? (
          <p
            className={cm.cn(cm.sp('px', 5), cm.sp('py', 6), cm.textSize('sm'))}
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {t(
              'profile.noActivity',
              {},
              {
                defaultValue:
                  'No requests have been fired yet — head to the Workspace tab to make one.',
              },
            )}
          </p>
        ) : (
          <ul className={cm.cn(cm.divider('y'))} style={{ borderColor: PANEL_BORDER }}>
            {recentHistory.map((entry) => (
              <li
                key={entry.id}
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(3),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                )}
                style={{
                  borderBottom: `1px solid ${PANEL_BORDER}`,
                  color: 'var(--color-text-primary)',
                }}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                  style={{ color: 'var(--color-primary)' }}
                  aria-hidden="true"
                >
                  bolt
                </span>
                <span
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('extrabold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.minW({ rem: 3 }),
                  )}
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {entry.method ?? 'GET'}
                </span>
                <span className={cm.cn(cm.flexFactor(1), cm.textTruncate)}>{entry.url ?? ''}</span>
                <span
                  style={{
                    color:
                      (entry.status_code ?? 0) >= 400
                        ? 'var(--color-error)'
                        : 'var(--color-success)',
                  }}
                >
                  {entry.status_code ?? '—'}
                </span>
                <span style={{ color: 'var(--color-text-secondary)' }}>
                  {entry.created_at ? fmtRelative(entry.created_at) : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
