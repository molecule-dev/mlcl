import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Sample {
  id: string
  name: string
  pack: string
  bpm: number
  key: string
  duration_seconds: number
  category: string
  cover_index: number
  is_loop?: boolean
  added_at?: string
}

interface SampleTableProps {
  samples: Sample[]
  /** Currently-previewing id — gets the violet pulse + filled play disk. */
  previewId?: string
  /** Hide the BPM column on narrow viewports. Defaults to true. */
  showBpm?: boolean
}

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
  'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)',
  'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
  'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)',
  'linear-gradient(135deg, #eab308 0%, #ca8a04 100%)',
  'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
  'linear-gradient(135deg, #14b8a6 0%, #0d9488 100%)',
]

const CATEGORY_COLOR: Record<string, string> = {
  get drums() {
    return getClassMap().textColor('rose-400')
  },
  get bass() {
    return getClassMap().textColor('amber-400')
  },
  get synth() {
    return getClassMap().textColor('violet-400')
  },
  get vocal() {
    return getClassMap().textColor('cyan-400')
  },
  get fx() {
    return getClassMap().textColor('emerald-400')
  },
}

function fmtDuration(s: number): string {
  if (s < 60) return `${s.toFixed(1)}s`
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, '0')}`
}

/**
 * Editorial sample-library table — uppercase 10px column headers,
 * hover row tint, inline preview disk, key + BPM tags, loop badge,
 * tabular monospaced duration.
 *
 * Translated from music-streaming's TrackTable.tsx pattern (uppercase
 * tracking-widest headers, hover row, divide-y separators), recoloured
 * with Fugue's lane-color category palette and re-spec'd for sample
 * metadata (key, BPM, pack, loop indicator).
 */
export function SampleTable({ samples, previewId, showBpm = true }: SampleTableProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (samples.length === 0) {
    return (
      <p
        className={cm.cn(
          cm.sp('py', 12),
          cm.textCenter,
          cm.textColor('on-surface-variant'),
          cm.textSize('sm'),
        )}
      >
        {t('sampleTable.empty', {}, { defaultValue: 'No samples in this section yet.' })}
      </p>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.overflow('hidden'),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
      )}
    >
      <div
        className={cm.cn(
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('flex'),
          cm.alignItems('center'),
          cm.gap(4),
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
        <span className={cm.cn(cm.w(10), cm.flexShrink(0))} aria-hidden="true" />
        <span className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
          {t('sampleTable.colName', {}, { defaultValue: 'Sample' })}
        </span>
        <span
          className={cm.cn(
            cm.display('hidden'),
            cm.when({ from: 'lg' }).display('block'),
            cm.w(32),
            cm.flexShrink(0),
          )}
        >
          {t('sampleTable.colPack', {}, { defaultValue: 'Pack' })}
        </span>
        <span
          className={cm.cn(
            cm.display('hidden'),
            cm.when({ from: 'lg' }).display('block'),
            cm.w(20),
            cm.flexShrink(0),
          )}
        >
          {t('sampleTable.colKey', {}, { defaultValue: 'Key' })}
        </span>
        {showBpm && (
          <span
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('block'),
              cm.w(20),
              cm.flexShrink(0),
              cm.tabularNumbers,
            )}
          >
            {t('sampleTable.colBpm', {}, { defaultValue: 'BPM' })}
          </span>
        )}
        <span className={cm.cn(cm.w(16), cm.flexShrink(0), cm.textAlign('right'))}>
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.verticalAlign('middle'))}
            aria-hidden="true"
          >
            schedule
          </span>
        </span>
      </div>

      <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 50))}>
        {samples.map((s) => {
          const gradient = COVER_GRADIENTS[s.cover_index % COVER_GRADIENTS.length]
          const isPreviewing = previewId === s.id
          const categoryColor = CATEGORY_COLOR[s.category] ?? cm.textColor('primary')
          return (
            <li
              key={s.id}
              className={cm.cn(
                'group',
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(4),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition('colors'),
                isPreviewing ? cm.bgColor('surface-container', 40) : '',
              )}
            >
              <Link
                to={`/samples/${s.id}`}
                className={cm.cn(
                  cm.w(10),
                  cm.h(10),
                  cm.cornerRadius('md'),
                  cm.flexShrink(0),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.position('relative'),
                  cm.shadow(),
                )}
                style={{ background: gradient }}
                aria-label={t(
                  'sampleTable.previewAria',
                  { name: s.name },
                  { defaultValue: 'Preview {{name}}' },
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 18 }),
                    cm.textColor('white', 70),
                    cm.when({ group: 'hover' }).display('hidden'),
                  )}
                >
                  graphic_eq
                </span>
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 20 }),
                    cm.textColor('white'),
                    cm.display('hidden'),
                    cm.when({ group: 'hover' }).display('inline'),
                  )}
                >
                  play_arrow
                </span>
                {isPreviewing && (
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', -1),
                      cm.offset('right', -1),
                      cm.w(2.5),
                      cm.h(2.5),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary'),
                      cm.animation('pulse'),
                    )}
                    aria-hidden="true"
                  />
                )}
              </Link>
              <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                <Link
                  to={`/samples/${s.id}`}
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textTruncate,
                    cm.display('block'),
                    isPreviewing ? cm.textColor('primary') : cm.textColor('on-surface'),
                  )}
                >
                  {s.name}
                </Link>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.textTruncate,
                    categoryColor,
                    cm.fontWeight('semibold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                  )}
                >
                  {s.category}
                  {s.is_loop && (
                    <span
                      className={cm.cn(
                        cm.sp('ml', 2),
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.sp('px', 1.5),
                        cm.sp('py', { px: 1 }),
                        cm.cornerRadius('default'),
                        cm.textSize({ px: 9 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.bgColor('surface-container'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('sampleTable.loopBadge', {}, { defaultValue: 'Loop' })}
                    </span>
                  )}
                </p>
              </div>
              <span
                className={cm.cn(
                  cm.display('hidden'),
                  cm.when({ from: 'lg' }).display('block'),
                  cm.w(32),
                  cm.flexShrink(0),
                  cm.textTruncate,
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {s.pack}
              </span>
              <span
                className={cm.cn(
                  cm.display('hidden'),
                  cm.when({ from: 'lg' }).display('block'),
                  cm.w(20),
                  cm.flexShrink(0),
                  cm.textSize('sm'),
                  cm.fontFamily('mono'),
                  cm.tabularNumbers,
                  cm.textColor('on-surface'),
                )}
              >
                {s.key}
              </span>
              {showBpm && (
                <span
                  className={cm.cn(
                    cm.display('hidden'),
                    cm.when({ from: 'md' }).display('block'),
                    cm.w(20),
                    cm.flexShrink(0),
                    cm.textSize('sm'),
                    cm.fontFamily('mono'),
                    cm.tabularNumbers,
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {s.bpm}
                </span>
              )}
              <span
                className={cm.cn(
                  cm.w(16),
                  cm.flexShrink(0),
                  cm.textAlign('right'),
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.fontFamily('mono'),
                  cm.tabularNumbers,
                )}
              >
                {fmtDuration(s.duration_seconds)}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
