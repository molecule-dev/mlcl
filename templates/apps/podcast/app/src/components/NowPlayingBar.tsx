import { useEffect, useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import {
  cycleRate,
  hydrateFromServer,
  type PlayerState,
  seekBy,
  subscribe,
  togglePlay,
} from '../lib/player.js'

/**
 * Persistent bottom-of-screen player.
 *
 * State source: the singleton `player` module (NOT a per-component fetch
 * loop) — that's what makes audio survive route changes. The bar
 * subscribes once on mount and renders whatever the player module
 * publishes.
 *
 * Responsive: at <640px the desktop three-section layout (320px title
 * block + centered transport + 220px right block) cannot fit a 390px
 * screen, so a condensed single row renders instead — cover, truncating
 * title, transport cluster, rate pill — with the progress bar as a thin
 * strip across the top of the bar, the way mobile podcast apps do it.
 */
export function NowPlayingBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [state, setState] = useState<PlayerState | null>(null)

  useEffect(() => {
    const unsub = subscribe(setState)
    void hydrateFromServer()
    return unsub
  }, [])

  if (!state || !state.track) {
    return (
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('px', 6),
          cm.sp('py', 5),
          cm.position('fixed'),
          cm.offset('bottom', 0),
          cm.offset('left', 0),
          cm.offset('right', 0),
          cm.zIndex(40),
        )}
        style={{
          backgroundColor: 'var(--color-now-playing-bg)',
          color: 'var(--color-now-playing-text)',
          height: '88px',
        }}
        data-testid="now-playing-idle"
      >
        <p className={cm.cn(cm.textSize('sm'))} style={{ opacity: 0.6 }}>
          {t('nowPlaying.idle', {}, { defaultValue: 'Nothing playing — pick an episode' })}
        </p>
      </div>
    )
  }

  const dur = state.duration || state.track.duration_seconds || 0
  const positionPct = dur > 0 ? Math.min(100, (state.position / dur) * 100) : 0
  const fmt = (s: number) =>
    `${Math.floor(s / 60)}:${(Math.floor(s) % 60).toString().padStart(2, '0')}`
  const playing = state.isPlaying
  const playPauseAria = playing
    ? t('common.pause', {}, { defaultValue: 'Pause' })
    : t('common.play', {}, { defaultValue: 'Play' })

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'md' }),
        cm.sp('px', 4),
        cm.position('fixed'),
        cm.offset('bottom', 0),
        cm.offset('left', 0),
        cm.offset('right', 0),
        cm.zIndex(40),
      )}
      style={{
        backgroundColor: 'var(--color-now-playing-bg)',
        color: 'var(--color-now-playing-text)',
        height: '88px',
      }}
      data-testid="now-playing-bar"
    >
      {/* ── Mobile (<640px): condensed row; progress as a top strip ── */}
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.position('relative'),
          cm.w('full'),
          cm.minW(0),
          cm.hiddenFrom('sm'),
        )}
        style={{ height: '100%' }}
      >
        <div
          className={cm.cn(cm.h(11), cm.w(11), cm.cornerRadius('default'), cm.flexShrink(0))}
          style={{ background: `var(--color-cover-${state.track.cover_index ?? 0})` }}
          aria-hidden="true"
        />
        <div className={cm.cn(cm.flex1, cm.minW(0))}>
          <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'), cm.textTruncate)}>
            {state.track.episode_title}
          </p>
          <p className={cm.cn(cm.textSize('xs'), cm.textTruncate)} style={{ opacity: 0.7 }}>
            {state.track.show_title}
          </p>
        </div>
        <button
          type="button"
          onClick={() => seekBy(-30)}
          aria-label={t('nowPlaying.skipBack', {}, { defaultValue: 'Skip back 30s' })}
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.h(10),
            cm.w(10),
            cm.flexShrink(0),
            cm.cornerRadius('full'),
          )}
          style={{ color: 'inherit', opacity: 0.85 }}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            replay_30
          </span>
        </button>
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playPauseAria}
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.h(11),
            cm.w(11),
            cm.flexShrink(0),
            cm.cornerRadius('full'),
          )}
          style={{ backgroundColor: 'white', color: 'var(--color-now-playing-bg)' }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))} aria-hidden="true">
            {playing ? 'pause' : 'play_arrow'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => seekBy(30)}
          aria-label={t('nowPlaying.skipForward', {}, { defaultValue: 'Skip forward 30s' })}
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.h(10),
            cm.w(10),
            cm.flexShrink(0),
            cm.cornerRadius('full'),
          )}
          style={{ color: 'inherit', opacity: 0.85 }}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            forward_30
          </span>
        </button>
        {/* Thin progress strip across the very top of the bar. */}
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0, 'x'),
            cm.offset('top', 0),
            cm.h({ px: 3 }),
          )}
          style={{ backgroundColor: 'rgba(255,255,255,0.15)' }}
          aria-hidden="true"
        >
          <div
            style={{
              width: `${positionPct}%`,
              height: '100%',
              backgroundColor: 'white',
            }}
          />
        </div>
      </div>

      {/* ── Desktop (≥640px): three-section layout ── */}
      <div
        className={
          cm.flex({ align: 'center', gap: 'sm' }) +
          ' ' +
          cm.cn(
            cm.display('hidden'),
            cm.w({ px: 320 }),
            cm.flexShrink(0),
            cm.when({ from: 'sm' }).display('flex'),
          )
        }
      >
        <div
          className={cm.cn(cm.h(14), cm.w(14), cm.cornerRadius('default'), cm.flexShrink(0))}
          style={{ background: `var(--color-cover-${state.track.cover_index ?? 0})` }}
          aria-hidden="true"
        />
        <div className={cm.minW(0)}>
          <p
            className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'), cm.textTruncate)}
            data-testid="now-playing-title"
          >
            {state.track.episode_title}
          </p>
          <p className={cm.cn(cm.textSize('xs'), cm.textTruncate)} style={{ opacity: 0.7 }}>
            {state.track.show_title}
          </p>
        </div>
      </div>

      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', gap: 'xs' }),
          cm.flex1,
          cm.display('hidden'),
          cm.when({ from: 'sm' }).display('flex'),
        )}
      >
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <TransportButton
            label={t('nowPlaying.skipBack', {}, { defaultValue: 'Skip back 30s' })}
            icon="replay_30"
            onClick={() => seekBy(-30)}
          />
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playPauseAria}
            className={cm.cn(
              cm.h(11),
              cm.w(11),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.cornerRadius('full'),
            )}
            style={{ backgroundColor: 'white', color: 'var(--color-now-playing-bg)' }}
            data-testid="now-playing-toggle"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))} aria-hidden="true">
              {playing ? 'pause' : 'play_arrow'}
            </span>
          </button>
          <TransportButton
            label={t('nowPlaying.skipForward', {}, { defaultValue: 'Skip forward 30s' })}
            icon="forward_30"
            onClick={() => seekBy(30)}
          />
        </div>
        <div
          className={cm.flex({ align: 'center', gap: 'sm' })}
          style={{ width: '100%', maxWidth: '600px' }}
        >
          <span
            className={cm.cn(cm.textSize('xs'))}
            style={{ opacity: 0.6, fontFamily: 'var(--mol-font-mono)' }}
          >
            {fmt(state.position)}
          </span>
          <div
            className={cm.flex1}
            style={{
              height: '4px',
              backgroundColor: 'rgba(255,255,255,0.15)',
              borderRadius: '2px',
            }}
          >
            <div
              style={{
                width: `${positionPct}%`,
                height: '100%',
                backgroundColor: 'white',
                borderRadius: '2px',
              }}
            />
          </div>
          <span
            className={cm.cn(cm.textSize('xs'))}
            style={{ opacity: 0.6, fontFamily: 'var(--mol-font-mono)' }}
          >
            {fmt(dur)}
          </span>
        </div>
      </div>

      <div
        className={
          cm.flex({ align: 'center', gap: 'sm' }) +
          ' ' +
          cm.cn(
            cm.w({ px: 220 }),
            cm.flexShrink(0),
            cm.display('hidden'),
            cm.when({ from: 'sm' }).display('flex'),
          )
        }
        style={{ justifyContent: 'flex-end' }}
      >
        <button
          type="button"
          onClick={() => cycleRate()}
          aria-label={t('nowPlaying.speedAria', {}, { defaultValue: 'Playback speed' })}
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('full'),
          )}
          style={{ color: 'inherit', border: '1px solid rgba(255,255,255,0.2)' }}
          data-testid="now-playing-rate"
        >
          {state.rate}×
        </button>
      </div>
    </div>
  )
}

function TransportButton({
  label,
  icon,
  onClick,
}: {
  label: string
  icon: string
  onClick: () => void
}) {
  const cm = getClassMap()
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cm.cn(
        cm.h(8),
        cm.w(8),
        cm.flex({ align: 'center', justify: 'center' }),
        cm.cornerRadius('full'),
      )}
      style={{ color: 'inherit', opacity: 0.85 }}
    >
      <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
        {icon}
      </span>
    </button>
  )
}
