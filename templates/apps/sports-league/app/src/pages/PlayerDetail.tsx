import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface PlayerProfile {
  id: string
  name: string
  team_id?: string
  team_name?: string
  team_abbr?: string
  team_color?: string
  position?: string
  jersey?: number
  height?: string
  weight?: string
  age?: number
  goals?: number
  assists?: number
  points?: number
  games_played?: number
  shots?: number
  shooting_pct?: number
}

const FALLBACK: PlayerProfile = {
  id: 'p1',
  name: 'Diego Marquez',
  team_id: 't1',
  team_name: 'Atlas United',
  team_abbr: 'ATL',
  team_color: '#0e7490',
  position: 'F',
  jersey: 9,
  height: '6\'1"',
  weight: '178 lb',
  age: 27,
  games_played: 24,
  goals: 24,
  assists: 8,
  points: 32,
  shots: 96,
  shooting_pct: 0.25,
}

function unwrapSingle<T>(v: unknown): T | null {
  if (!v) return null
  if (typeof v === 'object' && 'data' in v) return (v as { data: T }).data
  return v as T
}

export function PlayerDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id = 'p1' } = useParams<{ id: string }>()
  const [player, setPlayer] = useState<PlayerProfile>(FALLBACK)

  useEffect(() => {
    let cancelled = false
    http
      .get(`/api/players/${id}`)
      .then((p) => {
        if (!cancelled) {
          const detail = unwrapSingle<PlayerProfile>(p)
          if (detail) setPlayer(detail)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [http, id])

  return (
    <div
      className={cm.cn(
        cm.sp('px', 4),
        cm.sp('py', 6),
        cm.when({ from: 'sm' }).sp('px', 8),
        cm.when({ from: 'sm' }).sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.stack(8),
      )}
    >
      <Link
        to="/players"
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('bold'),
          cm.textColor('primary'),
          cm.when({ on: 'hover' }).textDecoration('underline'),
          cm.display('inline-flex'),
          cm.alignItems('center'),
          cm.gap(1),
          cm.w('fit'),
        )}
      >
        <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
          arrow_back
        </span>
        {t('playerDetail.back', {}, { defaultValue: 'Back to players' })}
      </Link>

      <section
        className={cm.cn(
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.shadow('xl'),
          cm.sp('p', 5),
          cm.when({ from: 'sm' }).sp('p', 8),
          cm.when({ from: 'md' }).sp('p', 10),
        )}
        style={{
          background: `linear-gradient(135deg, ${player.team_color ?? 'var(--color-primary)'} 0%, #0c4a6e 60%, #0f172a 100%)`,
        }}
      >
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(3),
            cm.gap(6),
            cm.alignItems('start'),
          )}
        >
          <div className={cm.cn(cm.when({ from: 'md' }).columnSpan(2))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.28 }),
                cm.textColor('white', 70),
                cm.sp('mb', 3),
              )}
            >
              {player.team_abbr ?? '—'} · #{player.jersey ?? '—'} · {player.position ?? '—'}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
              )}
            >
              {player.name}
            </h1>
            {player.team_id ? (
              <Link
                to={`/teams/${player.team_id}`}
                className={cm.cn(
                  cm.sp('mt', 3),
                  cm.display('inline-block'),
                  cm.textSize('sm'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('bold'),
                  cm.textColor('white', 80),
                  cm.when({ on: 'hover' }).textColor('white'),
                )}
              >
                {player.team_name ?? player.team_abbr ?? '—'} →
              </Link>
            ) : null}
          </div>
          <div className={cm.cn(cm.when({ from: 'md' }).textAlign('right'))}>
            <span
              className={cm.cn(
                cm.textSize('6xl'),
                cm.when({ from: 'md' }).textSize('7xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                cm.lineHeight('none'),
                cm.display('block'),
              )}
              style={{ fontFamily: "'JetBrains Mono', monospace" }}
            >
              {player.points ?? 0}
            </span>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.28 }),
                cm.textColor('white', 70),
              )}
            >
              {t('playerDetail.pointsLabel', {}, { defaultValue: 'Season Points' })}
            </span>
          </div>
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('bottom', -24),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
          aria-hidden="true"
        />
      </section>

      <section
        className={cm.cn(
          cm.grid({ gap: 'md' }),
          cm.gridColumns(2),
          cm.when({ from: 'md' }).gridColumns(4),
        )}
      >
        {[
          {
            k: 'gp',
            label: t('playerDetail.statGP', {}, { defaultValue: 'Games' }),
            value: String(player.games_played ?? 0),
            tone: 'var(--color-primary)',
          },
          {
            k: 'g',
            label: t('playerDetail.statG', {}, { defaultValue: 'Goals' }),
            value: String(player.goals ?? 0),
            tone: 'var(--color-win)',
          },
          {
            k: 'a',
            label: t('playerDetail.statA', {}, { defaultValue: 'Assists' }),
            value: String(player.assists ?? 0),
            tone: 'var(--color-accent)',
          },
          {
            k: 'pct',
            label: t('playerDetail.statPct', {}, { defaultValue: 'Shoot %' }),
            value: ((player.shooting_pct ?? 0) * 100).toFixed(1) + '%',
            tone: 'var(--color-live)',
          },
        ].map((s) => (
          <div
            key={s.k}
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'xs' }),
              cm.sp('p', 5),
              cm.cornerRadius('xl'),
              cm.bgColor('surface'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline', undefined, 40),
              cm.accentCard({ tone: 'custom' }),
            )}
            style={{ ['--mol-accent' as string]: s.tone }}
          >
            <span className={cm.cn(cm.accentCardLabel({ tone: 'custom' }), cm.fontWeight('black'))}>
              {s.label}
            </span>
            <span
              className={cm.cn(cm.textSize('3xl'), cm.fontWeight('extrabold'), cm.tabularNumbers)}
              style={{ fontFamily: "'JetBrains Mono', monospace" }}
            >
              {s.value}
            </span>
          </div>
        ))}
      </section>

      <section className={cm.stack(4)}>
        <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
          {t('nav.profile', {}, { defaultValue: 'Profile' })}
        </h2>
        <dl
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.display('grid'),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.gap(6),
          )}
        >
          {[
            {
              label: t('playerDetail.height', {}, { defaultValue: 'Height' }),
              value: player.height ?? '—',
            },
            {
              label: t('playerDetail.weight', {}, { defaultValue: 'Weight' }),
              value: player.weight ?? '—',
            },
            {
              label: t('playerDetail.age', {}, { defaultValue: 'Age' }),
              value: player.age != null ? String(player.age) : '—',
            },
            {
              label: t('playerDetail.shots', {}, { defaultValue: 'Shots' }),
              value: String(player.shots ?? 0),
            },
          ].map((item) => (
            <div key={item.label}>
              <dt
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {item.label}
              </dt>
              <dd
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.tabularNumbers,
                )}
                style={{ fontFamily: "'JetBrains Mono', monospace" }}
              >
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
