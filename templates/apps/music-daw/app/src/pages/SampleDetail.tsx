import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { unwrapSingle } from '@molecule/app-http'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface SampleDetailRow {
  id: string
  user_id: string | null
  name: string
  pack: string
  bpm: number
  key: string
  duration_seconds: number
  category: string
  cover_index: number
  is_loop: boolean
  url: string
  is_public: boolean
  tags?: string[]
  waveform_peaks?: number[] | null
}

const FALLBACK_PEAKS = Array.from({ length: 96 }, (_, i) => {
  const phase = (i / 96) * Math.PI * 4
  const envelope = Math.sin((i / 96) * Math.PI)
  return 0.4 + Math.abs(Math.sin(phase) * envelope) * 0.6
})

export function SampleDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const [detail, setDetail] = useState<SampleDetailRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const [busy, setBusy] = useState<'loop' | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    http
      .get<unknown>(`/api/samples/${id}`)
      .then((res) => {
        if (cancelled) return
        const row = unwrapSingle<SampleDetailRow>(res.data)
        if (!row) {
          setError(t('sampleDetail.notFound', {}, { defaultValue: 'Sample not found.' }))
        } else {
          setDetail(row)
        }
        setLoading(false)
      })
      .catch(() => {
        if (!cancelled) {
          setError(t('sampleDetail.notFound', {}, { defaultValue: 'Sample not found.' }))
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  const handlePreview = () => {
    setPreviewing((p) => !p)
    setStatusMsg(
      t('sampleDetail.previewToggled', {}, { defaultValue: 'Preview transport toggled.' }),
    )
  }

  const handleToggleLoop = async () => {
    if (!detail || detail.user_id == null) {
      setStatusMsg(
        t(
          'sampleDetail.libraryReadOnly',
          {},
          {
            defaultValue: 'Library samples are read-only — duplicate to your collection to edit.',
          },
        ),
      )
      return
    }
    setBusy('loop')
    try {
      const res = await http.put<unknown>(`/api/samples/${detail.id}`, {
        is_loop: !detail.is_loop,
      })
      const updated = unwrapSingle<SampleDetailRow>(res.data)
      if (updated) setDetail(updated)
      setStatusMsg(t('sampleDetail.loopUpdated', {}, { defaultValue: 'Loop flag saved.' }))
    } catch (error) {
      setStatusMsg(
        t('sampleDetail.loopFailed', {}, { defaultValue: 'Failed to update loop flag.' }),
      )
      logError('sampleDetail.toggleLoop', error)
    } finally {
      setBusy(null)
    }
  }

  if (loading) {
    return (
      <div className={cm.cn(cm.maxW('5xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 8))}>
        <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
          {t('sampleDetail.loading', {}, { defaultValue: 'Loading sample…' })}
        </p>
      </div>
    )
  }

  if (error || !detail) {
    return (
      <div
        className={cm.cn(
          cm.maxW('5xl'),
          cm.mxAuto,
          cm.sp('px', 6),
          cm.sp('py', 8),
          cm.spaceBetween(4, 'vertical'),
        )}
      >
        <Link
          to="/samples"
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(1),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_back
          </span>
          {t('nav.library', {}, { defaultValue: 'Library' })}
        </Link>
        <p
          role="alert"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-error-container'),
            cm.bgColor('error-container'),
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.cornerRadius('lg'),
          )}
        >
          {error ?? t('sampleDetail.notFound', {}, { defaultValue: 'Sample not found.' })}
        </p>
      </div>
    )
  }

  const peaks =
    detail.waveform_peaks && detail.waveform_peaks.length > 0
      ? detail.waveform_peaks
      : FALLBACK_PEAKS
  const sliceIndices = peaks.map((_, i) => (i % 12 === 0 ? i : -1)).filter((i) => i >= 0)

  return (
    <div
      className={cm.cn(
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.sp('px', 6),
        cm.sp('py', 8),
        cm.spaceBetween(8, 'vertical'),
      )}
    >
      <header className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
        <Link
          to="/samples"
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(1),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_back
          </span>
          {t('nav.library', {}, { defaultValue: 'Library' })}
        </Link>
      </header>

      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.shadow('2xl'),
        )}
        style={{
          background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 50%, #ec4899 100%)',
          minHeight: '280px',
        }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.sp('p', 8),
            cm.when({ from: 'lg' }).sp('p', 10),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(12),
            cm.gap(6),
            cm.alignItems('end'),
            cm.minH({ px: 280 }),
          )}
        >
          <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(8))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 70),
              )}
            >
              {detail.pack}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.05 }),
                cm.sp('mt', 2),
              )}
            >
              {detail.name}
            </h1>
            <div
              className={cm.cn(
                cm.sp('mt', 4),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(3),
                cm.flexWrap('wrap'),
                cm.textSize({ px: 13 }),
                cm.fontFamily('mono'),
                cm.tabularNumbers,
                cm.textColor('white', 85),
              )}
            >
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface', 20),
                  cm.backdropBlur('md'),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {detail.category}
              </span>
              {detail.bpm > 0 && <span>{detail.bpm} BPM</span>}
              {detail.bpm > 0 && <span aria-hidden="true">·</span>}
              <span>{detail.key || '—'}</span>
              <span aria-hidden="true">·</span>
              <span>{detail.duration_seconds.toFixed(1)}s</span>
              {detail.is_loop && (
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface', 20),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                >
                  {t('sampleTable.loopBadge', {}, { defaultValue: 'Loop' })}
                </span>
              )}
            </div>
          </div>
          <div
            className={cm.cn(
              cm.when({ from: 'lg' }).columnSpan(4),
              cm.display('flex'),
              cm.justifyContent('end'),
            )}
          >
            <button
              onClick={handlePreview}
              type="button"
              className={cm.cn(
                cm.w(20),
                cm.h(20),
                cm.cornerRadius('full'),
                cm.bgColor('surface'),
                cm.textColor('on-surface'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.shadow('2xl'),
                cm.when({ on: 'hover' }).scale(105),
                cm.transition('transform'),
              )}
              aria-label={t('sampleDetail.previewAria', {}, { defaultValue: 'Preview sample' })}
              aria-pressed={previewing}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 44 }))}>
                {previewing ? 'pause' : 'play_arrow'}
              </span>
            </button>
          </div>
        </div>
      </section>

      <section
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant'),
          cm.sp('p', 6),
          cm.spaceBetween(4, 'vertical'),
        )}
      >
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('sampleDetail.waveformHeading', {}, { defaultValue: 'Waveform' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            48 kHz · 24 bit
          </p>
        </div>
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.h(32),
            cm.cornerRadius('xl'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.sp('px', 3),
            cm.overflow('hidden'),
          )}
          style={{ background: 'rgba(139,92,246,0.06)' }}
        >
          <div
            className={cm.cn(
              cm.flexFactor(1),
              cm.h('full'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('between'),
            )}
          >
            {peaks.map((amp, i) => (
              <span
                key={i}
                className={cm.cn(cm.cornerRadius('full'))}
                style={{
                  width: '3px',
                  height: `${amp * 100}%`,
                  backgroundColor: sliceIndices.includes(i)
                    ? 'var(--daw-secondary)'
                    : 'var(--daw-primary)',
                  opacity: 0.85,
                }}
                aria-hidden="true"
              />
            ))}
          </div>
        </div>
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.flexWrap('wrap'),
          )}
        >
          <button
            onClick={handleToggleLoop}
            disabled={busy === 'loop'}
            type="button"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.bgColor('surface-container'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              all_inclusive
            </span>
            {detail.is_loop
              ? t('sampleDetail.loopOn', {}, { defaultValue: 'Loop · on' })
              : t('sampleDetail.loopOff', {}, { defaultValue: 'Loop · off' })}
          </button>
          <a
            href={detail.url}
            download
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.bgColor('surface-container'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              download
            </span>
            {t('common.download', {}, { defaultValue: 'Download' })}
          </a>
        </div>
        {statusMsg && (
          <p role="status" className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {statusMsg}
          </p>
        )}
      </section>

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'md' }).gridColumns(3),
          cm.gap(4),
        )}
      >
        <KpiCard
          label={t('sampleDetail.kpi.bpm', {}, { defaultValue: 'BPM' })}
          value={detail.bpm > 0 ? detail.bpm.toString() : '—'}
          accent="var(--daw-primary)"
        />
        <KpiCard
          label={t('sampleDetail.kpi.key', {}, { defaultValue: 'Key' })}
          value={detail.key || '—'}
          accent="var(--daw-secondary)"
        />
        <KpiCard
          label={t('form.duration', {}, { defaultValue: 'Duration' })}
          value={`${detail.duration_seconds.toFixed(1)}s`}
          accent="var(--daw-track-audio)"
        />
      </section>

      {detail.tags && detail.tags.length > 0 && (
        <section
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.sp('p', 6),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.sp('mb', 3),
            )}
          >
            {t('form.tags', {}, { defaultValue: 'Tags' })}
          </h2>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.flexWrap('wrap'),
            )}
          >
            {detail.tags.map((tag) => (
              <span
                key={tag}
                className={cm.cn(
                  cm.sp('px', 2.5),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary-container'),
                )}
              >
                #{tag}
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function KpiCard({ label, value, accent }: { label: string; value: string; accent: string }) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.sp('p', 5),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
        cm.accentCard({ tone: 'custom' }),
      )}
      style={{ ['--mol-accent' as string]: accent }}
    >
      <p className={cm.accentCardLabel({ tone: 'custom' })}>{label}</p>
      <p
        className={cm.cn(
          cm.textSize('3xl'),
          cm.fontWeight('extrabold'),
          cm.tabularNumbers,
          cm.sp('mt', 1),
        )}
        style={{ color: accent }}
      >
        {value}
      </p>
    </div>
  )
}
