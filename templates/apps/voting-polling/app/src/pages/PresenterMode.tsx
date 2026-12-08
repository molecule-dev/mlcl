import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import type { RealtimeConnection } from '@molecule/app-realtime'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from '../components/BrandWordmark.js'
import { LiveResultsHero } from '../components/LiveResultsHero.js'
import { unwrap } from '../lib/api.js'
import { getRealtimeConnection } from '../lib/realtime.js'

interface PollRow {
  id: string
  title: string
  status: 'draft' | 'active' | 'closed'
  end_date?: string | null
}

interface ResultsTally {
  poll_id: string
  options?: Array<{ label: string; count?: number; score?: number }>
  total_votes: number
}

function pad(n: number) {
  return n.toString().padStart(2, '0')
}

function countdownLabel(endIso?: string | null, now = Date.now()): string {
  if (!endIso) return ''
  const t = new Date(endIso).getTime()
  if (!Number.isFinite(t)) return ''
  const diff = Math.max(0, Math.round((t - now) / 1000))
  const h = Math.floor(diff / 3600)
  const m = Math.floor((diff % 3600) / 60)
  const s = diff % 60
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

export function PresenterMode() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const [poll, setPoll] = useState<PollRow | null>(null)
  const [tally, setTally] = useState<ResultsTally | null>(null)
  const [now, setNow] = useState<number>(Date.now())
  const [error, setError] = useState<string | null>(null)
  const [fullscreen, setFullscreen] = useState(false)

  const refresh = useCallback(async () => {
    if (!id) return
    try {
      const [pollRes, resultsRes] = await Promise.all([
        http.get<PollRow>(`/api/polls/${id}`),
        http.get<ResultsTally>(`/api/results/${id}`),
      ])
      setPoll(unwrap<PollRow>(pollRes.data) ?? null)
      setTally(unwrap<ResultsTally>(resultsRes.data) ?? null)
      setError(null)
    } catch (err) {
      setError((err as Error).message ?? 'Failed to load')
    }
  }, [http, id])

  useEffect(() => {
    void refresh()
    const handle = window.setInterval(() => {
      setNow(Date.now())
    }, 4000)
    return () => window.clearInterval(handle)
  }, [refresh])

  // Live poll — the API broadcasts vote/poll/question events to the owner-guarded
  // `poll:<id>` room (handlers/{polls,votes,audience_questions}.ts). Join it and
  // refresh on each event so the presenter view updates instantly. Room + event names
  // MUST match the server exactly. Owner-guarded room → the socket carries the auth
  // token (lib/realtime.ts).
  useEffect(() => {
    if (!id) return
    const room = `poll:${id}`
    const events = [
      'vote:cast',
      'poll:published',
      'poll:closed',
      'question:asked',
      'question:status',
    ]
    let active = true
    let connection: RealtimeConnection | null = null
    const onEvent = () => {
      void refresh()
    }
    getRealtimeConnection()
      .then((conn) => {
        if (!active) return
        connection = conn
        for (const e of events) conn.on(e, onEvent)
        return conn.joinRoom(room)
      })
      .catch(() => {
        // Socket unavailable — the presenter still has the initial load.
      })
    return () => {
      active = false
      if (connection) {
        for (const e of events) connection.off(e, onEvent)
        connection.leaveRoom(room).catch(() => {})
      }
    }
  }, [id, refresh])

  useEffect(() => {
    function onChange() {
      setFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else {
        await document.documentElement.requestFullscreen()
      }
    } catch (_error) {
      // most browsers gate fullscreen on a user gesture; silently ignore if denied
    }
  }

  const total = tally?.total_votes ?? 0
  const options = useMemo(() => {
    if (!tally?.options) return []
    return tally.options.map((o, i) => ({
      id: `o-${i}`,
      label: o.label,
      votes: typeof o.count === 'number' ? o.count : Number(o.score ?? 0),
    }))
  }, [tally])
  const ttl = countdownLabel(poll?.end_date ?? null, now)

  if (!poll) {
    return (
      <div
        className={cm.cn(
          cm.minH('screen'),
          cm.bgColor('background'),
          cm.textColor('on-background'),
          cm.sp('px', 6),
          cm.sp('py', 16),
          cm.textAlign('center'),
        )}
      >
        {error ?? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-background'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -40),
          cm.offset('right', -40),
          cm.h({ rem: 40 }),
          cm.w({ rem: 40 }),
          cm.cornerRadius('full'),
          cm.bgColor('primary', 30),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -40),
          cm.offset('left', -32),
          cm.h({ rem: 36 }),
          cm.w({ rem: 36 }),
          cm.cornerRadius('full'),
          cm.bgColor('secondary-fixed', 20),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('between'),
          cm.sp('px', 12),
          cm.sp('py', 8),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 12 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('presenter.eyebrow', {}, { defaultValue: 'Live presenter' })}
          </p>
          <div className={cm.cn(cm.sp('mt', 1))}>
            <BrandWordmark as="span" size="lg" />
          </div>
        </div>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 10),
              cm.backdropBlur('md'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 10),
              cm.textSize({ px: 12 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            <span
              className={cm.cn(
                cm.display('inline-block'),
                cm.h(2),
                cm.w(2),
                cm.cornerRadius('full'),
                cm.bgColor('success'),
                cm.animation('pulse'),
              )}
              aria-hidden="true"
            />
            {poll.status === 'active'
              ? t('presenter.live', {}, { defaultValue: 'Live · projecting' })
              : poll.status === 'closed'
                ? t('presenter.closed', {}, { defaultValue: 'Closed · final tally' })
                : t('presenter.draft', {}, { defaultValue: 'Draft' })}
          </span>
          {ttl ? (
            <span
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                cm.letterSpacing('tighter'),
                cm.textColor('on-background'),
              )}
              data-test="presenter-countdown"
            >
              {ttl}
            </span>
          ) : null}
        </div>
      </div>

      <main
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('mx', 'auto'),
          cm.sp('pb', 32),
          cm.maxW('5xl'),
          cm.sp('px', 12),
        )}
      >
        <h1
          className={cm.cn(
            cm.sp('mt', 4),
            cm.textSize('5xl'),
            cm.when({ from: 'md' }).textSize('6xl'),
            cm.when({ from: 'lg' }).textSize('7xl'),
            cm.fontWeight('extrabold'),
            cm.lineHeight({ ratio: 0.95 }),
            cm.letterSpacing('tight'),
            cm.textColor('on-background'),
          )}
          data-test="presenter-title"
        >
          {poll.title}
        </h1>
        <p
          className={cm.cn(
            cm.sp('mt', 4),
            cm.textSize('lg'),
            cm.textColor('on-surface-variant'),
            cm.fontWeight('medium'),
          )}
          data-test="presenter-total"
        >
          {t('presenter.totalVotes', { count: total }, { defaultValue: '{{count}} ballots cast' })}
        </p>

        <div className={cm.sp('mt', 12)}>
          <LiveResultsHero
            eyebrow={t('presenter.heroEyebrow', {}, { defaultValue: 'Live tally' })}
            title={poll.title}
            totalVotes={total}
            state={poll.status === 'closed' ? 'closed' : 'live'}
            options={options}
            caption={t(
              'presenter.heroCaption',
              {},
              { defaultValue: 'Bars update every 4 seconds — driven by real-time vote counts.' },
            )}
          />
        </div>
      </main>

      <footer
        className={cm.cn(
          cm.position('fixed'),
          cm.offset('bottom', 6),
          cm.inset(0, 'x'),
          cm.zIndex(20),
          cm.display('flex'),
          cm.justifyContent('center'),
          cm.pointerEvents('none'),
        )}
      >
        <div
          className={cm.cn(
            cm.pointerEvents('auto'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container', 90),
            cm.backdropBlur('md'),
            cm.borderWidth(),
            cm.borderColor('surface', undefined, 10),
            cm.shadow('xl'),
          )}
        >
          <Link
            to={`/polls/${poll.id}/live`}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.cornerRadius('xl'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface', 10),
              cm.transition('colors'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
              dashboard
            </span>
            {t('presenter.toolbar.exit', {}, { defaultValue: 'Exit presenter' })}
          </Link>
          <Link
            to={`/polls/${poll.id}/qa`}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.cornerRadius('xl'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface', 10),
              cm.transition('colors'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
              forum
            </span>
            {t('presenter.toolbar.qa', {}, { defaultValue: 'Take a question' })}
          </Link>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.cornerRadius('xl'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
            )}
            data-test="presenter-fullscreen"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
              {fullscreen ? 'fullscreen_exit' : 'fullscreen'}
            </span>
            {fullscreen
              ? t('presenter.toolbar.exitFullscreen', {}, { defaultValue: 'Exit fullscreen' })
              : t('presenter.toolbar.fullscreen', {}, { defaultValue: 'Fullscreen' })}
          </button>
        </div>
      </footer>
    </div>
  )
}
