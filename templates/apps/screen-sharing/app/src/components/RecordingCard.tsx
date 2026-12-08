/**
 * Polished video card — 16:9 thumbnail with duration badge and hover overlay,
 * title in bold sm, view-count + relative-time meta row underneath.
 *
 * Translated from team-chat's MessagePreviewCard surface treatment, with the
 * visual richness of personal-finance/AccountTile (border accent + hover lift).
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface RecordingCardData {
  id: string | number
  title: string
  thumbnail_url?: string | null
  duration_seconds: number
  view_count: number
  visibility?: 'public' | 'private' | 'team' | string
  status?: 'ready' | 'processing' | 'live' | string
  author_name?: string | null
  created_at?: string
  posterEmoji?: string
}

interface RecordingCardProps {
  recording: RecordingCardData
  variant?: 'grid' | 'list'
}

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

function formatRelative(iso: string | undefined): string {
  if (!iso) return ''
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return ''
  const diffMs = Date.now() - then
  const minutes = Math.floor(diffMs / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(iso).toLocaleDateString()
}

const statusColor: Record<string, string> = {
  get ready() {
    return getClassMap().bgColor('emerald-500')
  },
  get processing() {
    return getClassMap().bgColor('amber-500')
  },
  get live() {
    return getClassMap().cn(getClassMap().bgColor('red-500'), getClassMap().animation('pulse'))
  },
}

const visibilityIcon: Record<string, string> = {
  public: 'public',
  private: 'lock',
  team: 'group',
}

export function RecordingCard({ recording, variant = 'grid' }: RecordingCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const status = recording.status ?? 'ready'
  const visibility = recording.visibility ?? 'private'

  return (
    <Link
      to={`/recordings/${recording.id}`}
      className={cm.cn(
        'group',
        cm.display('block'),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
        cm.overflow('hidden'),
        cm.borderWidth(),
        cm.borderColor('outline-variant'),
        variant === 'list' && cm.display('flex'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.gradientDirection('br'),
          cm.gradientFrom({ var: '--color-brand-deep-a' }),
          cm.gradientVia({ var: '--color-brand-deep-b' }),
          cm.gradientTo({ var: '--color-brand-gradient-from' }),
          variant === 'grid'
            ? cm.cn(cm.aspectRatio('video'), cm.w('full'))
            : cm.cn(cm.aspectRatio('video'), cm.w(56), cm.flexShrink(0)),
        )}
      >
        {recording.thumbnail_url ? (
          <img
            src={recording.thumbnail_url}
            alt={recording.title}
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.w('full'),
              cm.h('full'),
              cm.objectFit('cover'),
              cm.transition('transform'),
              cm.when({ group: 'hover' }).scale(105),
            )}
          />
        ) : (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.position('absolute'),
              cm.inset(0),
              cm.textSize('7xl'),
            )}
          >
            <span aria-hidden="true">{recording.posterEmoji ?? '🎬'}</span>
          </div>
        )}
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.gradientDirection('t'),
            cm.gradientFrom('black', 60),
            cm.gradientTo('transparent'),
            cm.opacity(90),
          )}
        />
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.position('absolute'),
            cm.inset(0),
            cm.opacity(0),
            cm.when({ group: 'hover' }).opacity(100),
            cm.transition('opacity'),
          )}
        >
          <span
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(14),
              cm.h(14),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 95),
              cm.textColor({ var: '--color-brand-gradient-from' }),
              cm.shadow('xl'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}>play_arrow</span>
          </span>
        </div>
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', 2),
            cm.offset('right', 2),
            cm.cornerRadius('md'),
            cm.bgColor('foreground', 75),
            cm.textColor('white'),
            cm.textSize({ px: 11 }),
            cm.fontFamily('mono'),
            cm.fontWeight('semibold'),
            cm.sp('px', 2),
            cm.sp('py', 0.5),
          )}
        >
          {formatDuration(recording.duration_seconds)}
        </span>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', gap: 1 }),
            cm.position('absolute'),
            cm.offset('top', 2),
            cm.offset('left', 2),
            cm.cornerRadius('full'),
            cm.bgColor('foreground', 55),
            cm.backdropBlur('md'),
            cm.textColor('white'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('px', 2),
            cm.sp('py', 1),
          )}
        >
          <span
            className={cm.cn(
              cm.w(2),
              cm.h(2),
              cm.roundedFull,
              statusColor[status] ?? cm.bgColor('border-secondary'),
            )}
          />
          {t(`recording.status.${status}`, {}, { defaultValue: status })}
        </span>
      </div>
      <div className={cm.cn(cm.sp('p', 4), cm.flex1, cm.stack(1))}>
        <h3
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.textColor('on-surface'),
            cm.lineClamp(2),
            cm.lineHeight('snug'),
          )}
        >
          {recording.title}
        </h3>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span className={cm.cn(cm.flex({ align: 'center', gap: 1 }))}>
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>visibility</span>
            {t(
              'recording.viewCount',
              { count: recording.view_count },
              { defaultValue: '{{count}} views' },
            )}
          </span>
          <span className={cm.cn(cm.flex({ align: 'center', gap: 1 }))}>
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
              {visibilityIcon[visibility] ?? 'lock'}
            </span>
            {formatRelative(recording.created_at)}
          </span>
        </div>
      </div>
    </Link>
  )
}
