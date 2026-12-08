/**
 * Integrations — toggle which integrations are enabled. Selections
 * persist to /api/profile/me preferences so they survive reloads. The
 * actual OAuth flow per-provider is wired by the host's Pro plan;
 * a callout makes that explicit.
 */

import { useEffect, useState } from 'react'

import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useOptimisticValue, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapSingle } from '../lib/unwrap.js'

interface Integration {
  key: string
  name: string
  category: 'calendar' | 'video' | 'payments'
  blurb: string
  icon: string
  tint: string
}

interface ProfileResponse {
  user: {
    preferences?: { integrations?: Record<string, boolean> } & Record<string, unknown>
  }
}

const INTEGRATIONS: Integration[] = [
  {
    key: 'google-calendar',
    name: 'Google Calendar',
    category: 'calendar',
    blurb: 'Two-way sync — writes new bookings and reads existing events.',
    icon: 'event_available',
    tint: '#4285f4',
  },
  {
    key: 'outlook',
    name: 'Outlook',
    category: 'calendar',
    blurb: 'Read & write Office 365 calendars, including delegated mailboxes.',
    icon: 'mail',
    tint: '#0078d4',
  },
  {
    key: 'apple-calendar',
    name: 'Apple Calendar',
    category: 'calendar',
    blurb: 'CalDAV bridge for iCloud — pulls busy times across all your devices.',
    icon: 'event',
    // Mid-gray (Apple graphite) — near-black #1d1d1f was invisible in dark mode.
    tint: '#6e6e73',
  },
  {
    key: 'google-meet',
    name: 'Google Meet',
    category: 'video',
    blurb: 'Auto-generates a Meet link for every confirmed booking.',
    icon: 'videocam',
    tint: '#34a853',
  },
  {
    key: 'zoom',
    name: 'Zoom',
    category: 'video',
    blurb: 'Adds a Zoom link to every meeting and respects host availability.',
    icon: 'video_camera_front',
    tint: '#2D8CFF',
  },
  {
    key: 'stripe',
    name: 'Stripe',
    category: 'payments',
    blurb: 'Charge invitees up-front for paid sessions — refunds on cancellation.',
    icon: 'payments',
    tint: '#635bff',
  },
]

const CATEGORIES = [
  { key: 'calendar', label: 'Calendars' },
  { key: 'video', label: 'Video' },
  { key: 'payments', label: 'Payments' },
] as const

export function Integrations() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [serverConnected, setServerConnected] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/api/profile/me')
      .then((res) => unwrapSingle<ProfileResponse>(res))
      .then((profile) => {
        if (cancelled) return
        const ints = profile?.user?.preferences?.integrations ?? {}
        setServerConnected(ints)
      })
      .catch(() => {
        if (cancelled) return
        setError(t('integrations.loadError', {}, { defaultValue: 'Could not load integrations.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  // Each toggle shows its new state at once; saves run one at a time, in order, so a quick
  // second tap is never dropped and an older save never overwrites a newer choice.
  const connected = useOptimisticValue<Record<string, boolean>>({
    value: serverConnected,
    commit: async (next) => {
      const profileRes = await http.get('/api/profile/me')
      const profile = unwrapSingle<ProfileResponse>(profileRes)
      const prevPrefs = profile?.user?.preferences ?? {}
      await http.patch('/api/profile/me', {
        preferences: { ...prevPrefs, integrations: next },
      })
      return next
    },
    onError: (saveError) => {
      logError('integrations.save', saveError)
      setError(
        t('integrations.saveError', {}, { defaultValue: 'Could not save integration state.' }),
      )
    },
  })

  const toggle = (key: string) => {
    setError(null)
    connected.update((current) => ({ ...current, [key]: !current[key] }))
  }

  return (
    <div className={cm.cn(cm.stack(8), cm.sp('p', 8), cm.maxW({ px: 1200 }), cm.sp('mx', 'auto'))}>
      <header className={cm.stack(2)}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('nav.connections', {}, { defaultValue: 'Connections' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('nav.integrations', {}, { defaultValue: 'Integrations' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant', 80),
            cm.maxW('2xl'),
          )}
        >
          {t(
            'integrations.subtitle',
            {},
            {
              defaultValue:
                'Toggle the integrations you use. Calendar/video sync runs after OAuth is wired through your provider settings.',
            },
          )}
        </p>
        {connected.pending ? (
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })}
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            data-testid="integrations-error"
            className={cm.cn(cm.textSize('sm'), cm.textColor('error'), cm.fontWeight('semibold'))}
          >
            {error}
          </p>
        ) : null}
      </header>

      {loading ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : null}

      {CATEGORIES.map((cat) => (
        <section key={cat.key} className={cm.stack(4)}>
          <h2
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(`integrations.category.${cat.key}`, {}, { defaultValue: cat.label })}
          </h2>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {INTEGRATIONS.filter((i) => i.category === cat.key).map((i) => {
              const isConnected = !!connected.value[i.key]
              return (
                <div
                  key={i.key}
                  data-testid={`integration-${i.key}`}
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.flex({ direction: 'col' }),
                    cm.gap(5),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.transition('transform'),
                  )}
                >
                  <div className={cm.flex({ justify: 'between', align: 'start' })}>
                    <div
                      className={cm.cn(
                        cm.sp('p', 3),
                        cm.roundedFull,
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.shadow('sm'),
                      )}
                      style={{ backgroundColor: `${i.tint}1f`, color: i.tint }}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}
                        style={{ fontVariationSettings: "'FILL' 1" }}
                        aria-hidden="true"
                      >
                        {i.icon}
                      </span>
                    </div>
                    <span
                      data-testid={`integration-${i.key}-status`}
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.roundedFull,
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        isConnected
                          ? cm.cn(
                              cm.bgColor('success-container'),
                              cm.textColor('on-success-container'),
                            )
                          : cm.cn(
                              cm.bgColor('surface-container'),
                              cm.textColor('on-surface-variant'),
                            ),
                      )}
                    >
                      {isConnected
                        ? t('integrations.connected', {}, { defaultValue: 'Connected' })
                        : t('integrations.notConnected', {}, { defaultValue: 'Not connected' })}
                    </span>
                  </div>
                  <div className={cm.stack(2)}>
                    <h3
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('tight'),
                      )}
                    >
                      {i.name}
                    </h3>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.lineHeight('relaxed'),
                      )}
                    >
                      {t(`integrations.${i.key}.blurb`, {}, { defaultValue: i.blurb })}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid={`integration-${i.key}-toggle`}
                    onClick={() => toggle(i.key)}
                    className={cm.cn(
                      cm.sp('py', 3),
                      cm.roundedFull,
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                      cm.transition('colors'),
                      isConnected
                        ? cm.cn(
                            cm.borderWidth(),
                            cm.borderColor('error', undefined, 40),
                            cm.textColor('error'),
                            cm.when({ on: 'hover' }).bgColor('error-container', 30),
                          )
                        : cm.cn(
                            cm.textColor('white'),
                            cm.when({ on: 'hover' }).shadow('md'),
                            cm.when({ on: 'hover' }).shadowColor('primary', 30),
                          ),
                    )}
                    style={
                      !isConnected
                        ? {
                            background:
                              'linear-gradient(135deg, var(--color-primary), var(--color-primary-gradient-to))',
                          }
                        : undefined
                    }
                  >
                    {isConnected
                      ? t('integrations.disconnect', {}, { defaultValue: 'Disconnect' })
                      : t('common.connect', {}, { defaultValue: 'Connect' })}
                  </button>
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}

export default Integrations
