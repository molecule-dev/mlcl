import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Clip {
  id: string
  start_beat: number
  length_beats: number
  label?: string
}

export interface TrackLaneItem {
  id: string
  name: string
  type: 'audio' | 'midi' | 'instrument' | 'bus'
  lane_color: string
  clips: Clip[]
  muted?: boolean
  solo?: boolean
  armed?: boolean
  level?: number
  pan?: number
}

interface TrackLaneProps {
  tracks: TrackLaneItem[]
  /** Total beat span shown in the timeline. Defaults to 32. */
  totalBeats?: number
  /** Currently-selected track id — gets the brand left-accent border. */
  selectedId?: string
}

const TYPE_ICON: Record<TrackLaneItem['type'], string> = {
  audio: 'graphic_eq',
  midi: 'piano',
  instrument: 'music_note',
  bus: 'tune',
}

/**
 * DAW timeline track-lane stack — left header (color-pip + name +
 * mute/solo/arm pills) + right clip canvas with rounded clip blocks
 * tinted with the track lane color, alternating-row backgrounds, and
 * a vertical playhead.
 *
 * Translated from music-streaming's TrackTable.tsx (editorial divide-y
 * + uppercase header pattern), re-shaped into the DAW arrangement
 * spec from Fugue's DESIGN.md "Track Lane" component (3px lane-color
 * accent, lane-color clip blocks at 30% opacity, mute/solo/arm pills).
 */
export function TrackLane({ tracks, totalBeats = 32, selectedId }: TrackLaneProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.overflow('hidden'),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant'),
      )}
    >
      <div
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(2),
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <span className={cm.cn(cm.w(44), cm.flexShrink(0))}>
          {t('trackLane.colTrack', {}, { defaultValue: 'Track' })}
        </span>
        <span
          className={cm.cn(cm.flexFactor(1), cm.minW(0), cm.fontFamily('mono'), cm.tabularNumbers)}
        >
          {Array.from({ length: Math.min(totalBeats / 4, 16) }, (_, i) => (
            <span
              key={i}
              className={cm.cn(
                cm.display('inline-block'),
                cm.w({ percent: 6.25 }),
                cm.textSize({ px: 10 }),
              )}
            >
              {i * 4 + 1}
            </span>
          ))}
        </span>
      </div>

      <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 50))}>
        {tracks.map((track, i) => {
          const isSelected = selectedId === track.id
          const rowBg =
            i % 2 === 0
              ? cm.bgColor('surface-container-lowest')
              : cm.bgColor('surface-container', 30)
          return (
            <li
              key={track.id}
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                rowBg,
                track.muted ? cm.opacity(50) : '',
              )}
              style={{
                borderLeft: isSelected ? `3px solid ${track.lane_color}` : undefined,
                minHeight: '72px',
              }}
            >
              <div
                className={cm.cn(
                  cm.w(44),
                  cm.flexShrink(0),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 3),
                  cm.sp('py', 3),
                  cm.borderWidth(undefined, 'right'),
                  cm.borderColor('outline-variant'),
                )}
              >
                <span
                  className={cm.cn(cm.w(2), cm.h(10), cm.cornerRadius('sm'), cm.flexShrink(0))}
                  style={{ backgroundColor: track.lane_color }}
                  aria-hidden="true"
                />
                <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                  <p
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.textSize({ px: 13 }),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                      cm.textTruncate,
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('base'),
                        cm.textColor('on-surface-variant'),
                      )}
                      aria-hidden="true"
                    >
                      {TYPE_ICON[track.type]}
                    </span>
                    {track.name}
                  </p>
                  <div
                    className={cm.cn(
                      cm.sp('mt', 1),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
                    )}
                  >
                    <PillButton
                      on={!!track.muted}
                      color="var(--mol-color-text-secondary)"
                      label="M"
                    />
                    <PillButton on={!!track.solo} color="var(--daw-meter-yellow)" label="S" />
                    <PillButton on={!!track.armed} color="var(--daw-record)" label="R" />
                  </div>
                </div>
              </div>

              <div
                className={cm.cn(
                  cm.position('relative'),
                  cm.flexFactor(1),
                  cm.minW(0),
                  cm.h({ px: 72 }),
                )}
              >
                <div className={cm.cn(cm.position('absolute'), cm.inset(0), cm.display('flex'))}>
                  {Array.from({ length: totalBeats / 4 }, (_, beat) => (
                    <span
                      key={beat}
                      className={cm.cn(
                        cm.borderWidth(undefined, 'right'),
                        cm.borderColor('outline-variant', undefined, 30),
                        cm.flexFactor(1),
                      )}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                {track.clips.map((clip) => {
                  const left = (clip.start_beat / totalBeats) * 100
                  const width = (clip.length_beats / totalBeats) * 100
                  return (
                    <div
                      key={clip.id}
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('top', 2),
                        cm.offset('bottom', 2),
                        cm.cornerRadius('md'),
                        cm.borderWidth(),
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('semibold'),
                        cm.letterSpacing('tight'),
                        cm.overflow('hidden'),
                        cm.display('flex'),
                        cm.alignItems('end'),
                      )}
                      style={{
                        left: `${left}%`,
                        width: `${width}%`,
                        backgroundColor: `${track.lane_color}40`,
                        borderColor: `${track.lane_color}80`,
                        color: track.lane_color,
                      }}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize({ px: 14 }),
                          cm.sp('mr', 1),
                          cm.opacity(70),
                        )}
                        aria-hidden="true"
                      >
                        {TYPE_ICON[track.type]}
                      </span>
                      <span className={cm.cn(cm.textTruncate)}>{clip.label ?? track.name}</span>
                    </div>
                  )
                })}
                <span
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('top', 0),
                    cm.offset('bottom', 0),
                    cm.w('px'),
                  )}
                  style={{
                    left: '18%',
                    backgroundColor: 'var(--daw-playhead)',
                    boxShadow: '0 0 6px color-mix(in srgb, var(--daw-playhead) 70%, transparent)',
                  }}
                  aria-hidden="true"
                />
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function PillButton({ on, color, label }: { on: boolean; color: string; label: string }) {
  const cm = getClassMap()
  return (
    <span
      className={cm.cn(
        cm.display('inline-flex'),
        cm.alignItems('center'),
        cm.justifyContent('center'),
        cm.w(5),
        cm.h(5),
        cm.cornerRadius('sm'),
        cm.textSize({ px: 9 }),
        cm.fontWeight('black'),
        cm.letterSpacing('tighter'),
      )}
      style={{
        backgroundColor: on ? color : 'transparent',
        color: on ? '#0c0a13' : color,
        border: `1px solid ${color}80`,
      }}
      aria-hidden="true"
    >
      {label}
    </span>
  )
}
