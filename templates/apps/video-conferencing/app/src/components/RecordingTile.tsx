/**
 * Recording grid tile — 16:9 thumbnail with gradient overlay, duration pill
 * bottom-right, play button on hover, title/timestamp/host metadata below.
 *
 * Translated from blog/ArticleListItem.tsx (editorial card pattern) and
 * the polished §3.x media-tile recipes — solid radius, subtle shadow,
 * hover lift, frosted-glass duration pill.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface RecordingTileProps {
  id: string
  title: string
  hostName: string
  recordedAtLabel: string
  durationMinutes: number
  thumbnailUrl?: string
  onPlay: () => void
  onShare?: () => void
}

export function RecordingTile({
  title,
  hostName,
  recordedAtLabel,
  durationMinutes,
  thumbnailUrl,
  onPlay,
  onShare,
}: RecordingTileProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <article
      className={cm.cn(
        'group',
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.overflow('hidden'),
        cm.when({ on: 'hover' }).shadow('lg'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
      )}
    >
      <button
        type="button"
        onClick={onPlay}
        aria-label={t('recordingTile.play', {}, { defaultValue: 'Play recording' })}
        className={cm.cn(
          cm.position('relative'),
          cm.w('full'),
          cm.aspectRatio('video'),
          cm.display('block'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientVia('primary-dark'),
          cm.gradientTo('secondary'),
          cm.overflow('hidden'),
        )}
      >
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt=""
            className={cm.cn(
              cm.w('full'),
              cm.h('full'),
              cm.objectFit('cover'),
              cm.opacity(70),
              cm.when({ group: 'hover' }).opacity(90),
              cm.transition('opacity'),
            )}
          />
        ) : (
          <>
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', -12),
                cm.offset('bottom', -12),
                cm.w(40),
                cm.h(40),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 15),
                cm.blur('3xl'),
              )}
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('left', 6),
                cm.offset('top', 6),
                cm.w(20),
                cm.h(20),
                cm.cornerRadius('full'),
                cm.bgColor('secondary', 30),
                cm.blur('2xl'),
              )}
            />
          </>
        )}
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.gradientDirection('t'),
            cm.gradientFrom('black', 60),
            cm.gradientTo('transparent'),
          )}
        />
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
          )}
        >
          <span
            className={cm.cn(
              cm.w(14),
              cm.h(14),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 90),
              cm.backdropBlur('md'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.shadow('xl'),
              cm.when({ group: 'hover' }).scale(110),
              cm.transition('transform'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), cm.textColor('primary'))}>
              play_arrow
            </span>
          </span>
        </span>
        <span
          className={cm.cn(
            cm.sp('px', 2),
            cm.position('absolute'),
            cm.offset('bottom', 3),
            cm.offset('right', 3),
            cm.sp('py', 0.5),
            cm.textSize({ px: 10 }),
            cm.fontWeight('bold'),
            cm.letterSpacing('widest'),
            cm.textTransform('uppercase'),
            cm.cornerRadius('full'),
            cm.bgColor('foreground', 60),
            cm.backdropBlur('md'),
            cm.textColor('white'),
          )}
        >
          {t(
            'common.minutesMin',
            { minutes: durationMinutes },
            { defaultValue: '{{minutes}} min' },
          )}
        </span>
      </button>
      <div className={cm.cn(cm.sp('p', 5), cm.stack(2))}>
        <h3
          className={cm.cn(
            cm.textSize('base'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
            cm.lineClamp(2),
          )}
        >
          {title}
        </h3>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span>{hostName}</span>
          <span>{recordedAtLabel}</span>
        </div>
        {onShare && (
          <button
            type="button"
            onClick={onShare}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 1 }),
              cm.sp('mt', 2),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>share</span>
            <span>{t('common.share', {}, { defaultValue: 'Share' })}</span>
          </button>
        )}
      </div>
    </article>
  )
}
