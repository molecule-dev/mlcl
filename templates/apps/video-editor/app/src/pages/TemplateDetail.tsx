import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { unwrapSingle } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { RushesLayout } from '../components/RushesLayout.js'
import { TimelinePreview } from '../components/TimelinePreview.js'

interface TemplateRow {
  id: string
  name: string
  description?: string | null
  cover_image_url?: string | null
  category?: string | null
  is_premium?: boolean | null
  project_snapshot?: {
    width?: number
    height?: number
    fps?: number
    tracks?: Array<{ name?: string; type?: string; position?: number }>
  } | null
  created_at?: string | null
}

const SWATCH = 'linear-gradient(135deg, var(--video-cta-from), var(--video-cta-to))'

function aspectFromSnapshot(snap?: TemplateRow['project_snapshot']): string {
  const w = snap?.width
  const h = snap?.height
  if (!w || !h) return '16:9'
  if (w === h) return '1:1'
  if (w / h > 16 / 9 + 0.5) return '21:9'
  if (h > w) return '9:16'
  return '16:9'
}

export function TemplateDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const http = useHttpClient()
  const [tpl, setTpl] = useState<TemplateRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [applying, setApplying] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const res = await http.get(`/api/templates/${id}`)
        if (cancelled) return
        const data = unwrapSingle<TemplateRow>(res.data)
        if (!data || !data.id) throw new Error('Template not found')
        setTpl(data as TemplateRow)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load template.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [id, http])

  async function handleApply() {
    if (!tpl) return
    setApplying(true)
    setError(null)
    try {
      const res = await http.post(`/api/templates/${tpl.id}/use`, {})
      const created = unwrapSingle<{ id?: string }>(res.data)
      if (!created?.id) throw new Error('Project creation failed')
      void track({
        name: 'template.applied',
        properties: { template_id: tpl.id, project_id: created.id },
      })
      navigate(`/editor/${created.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to use template.')
      setApplying(false)
    }
  }

  if (loading) {
    return (
      <RushesLayout
        title={t('templateDetail.loading', {}, { defaultValue: 'Loading template…' })}
        breadcrumb="// templates"
      >
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor({ var: '--video-text-muted-alt' }),
            cm.fontFamily('mono'),
          )}
        >
          {t('templateDetail.loading', {}, { defaultValue: 'Loading template…' })}
        </p>
      </RushesLayout>
    )
  }
  if (error || !tpl) {
    return (
      <RushesLayout
        title={t('templateDetail.error', {}, { defaultValue: 'Template unavailable' })}
        breadcrumb="// templates"
      >
        <div className={cm.stack(4)}>
          <p
            role="alert"
            data-mol-id="template-error"
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor({ var: '--video-error-text' }),
              cm.fontFamily('mono'),
            )}
          >
            {error ?? t('templateDetail.notFound', {}, { defaultValue: 'Template not found.' })}
          </p>
          <Link
            to="/templates"
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor({ var: '--video-link' }),
              cm.when({ on: 'hover' }).textColor({ var: '--video-link-hover' }),
            )}
          >
            ← {t('templateDetail.back', {}, { defaultValue: 'Back to templates' })}
          </Link>
        </div>
      </RushesLayout>
    )
  }

  const snap = tpl.project_snapshot ?? {}
  const aspect = aspectFromSnapshot(snap)
  const tracks = snap.tracks ?? []

  return (
    <RushesLayout
      title={tpl.name}
      breadcrumb={t(
        'templateDetail.crumb',
        { id: tpl.id.slice(0, 8) },
        { defaultValue: '// templates › {{id}}' },
      )}
    >
      <div data-mol-id="template-detail" className={cm.cn(cm.stack(6))}>
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridTemplate([{ fr: 1 }, { px: 320 }]),
            cm.gap(6),
          )}
        >
          <section className={cm.cn(cm.stack(4))}>
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.aspectRatio('video'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor({ var: '--video-border-subtle' }),
                cm.overflow('hidden'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
              style={{ background: SWATCH }}
            >
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.appStyle('editor-dot-grid-24'),
                  cm.opacity(50),
                )}
              />
              <div
                className={cm.cn(
                  cm.position('relative'),
                  cm.zIndex(10),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.alignItems('center'),
                  cm.textAlign('center'),
                  cm.textColor('white', 90),
                  cm.gap(3),
                  cm.sp('px', 6),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 64 }))}>
                  auto_awesome
                </span>
                <p
                  data-mol-id="template-name"
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('lg'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {tpl.name}
                </p>
                <p
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('white', 70),
                  )}
                >
                  {aspect} · {snap.fps ?? 30}fps
                </p>
              </div>
            </div>
            <TimelinePreview
              caption={t(
                'templateDetail.timelineCaption',
                {},
                { defaultValue: 'Frame-paced template — drop in your clips and the timing stays.' },
              )}
            />
          </section>

          <aside className={cm.cn(cm.stack(4))}>
            <div
              className={cm.cn(
                cm.sp('p', 5),
                cm.stack(3),
                cm.cornerRadius('xl'),
                cm.bgColor({ var: '--video-panel-bg' }),
                cm.borderWidth(),
                cm.borderColor({ var: '--video-border-subtle' }),
              )}
            >
              <span
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--video-link' }),
                )}
              >
                {tpl.category ?? 'general'}
              </span>
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor({ var: '--video-text-primary' }),
                )}
              >
                {tpl.name}
              </h2>
              {tpl.description && (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor({ var: '--video-text-muted-alt' }),
                  )}
                >
                  {tpl.description}
                </p>
              )}
              <ul className={cm.cn(cm.stack(2), cm.textSize('xs'))}>
                <Row
                  label={t('templateDetail.aspect', {}, { defaultValue: 'Aspect' })}
                  value={aspect}
                />
                <Row
                  label={t('templateDetail.resolution', {}, { defaultValue: 'Resolution' })}
                  value={`${snap.width ?? 1920}×${snap.height ?? 1080}`}
                />
                <Row
                  label={t('templateDetail.fps', {}, { defaultValue: 'Frame rate' })}
                  value={`${snap.fps ?? 30} fps`}
                />
                <Row
                  label={t('templateDetail.trackCount', {}, { defaultValue: 'Tracks' })}
                  value={String(tracks.length)}
                />
              </ul>
            </div>

            <button
              type="button"
              data-mol-id="template-apply"
              onClick={handleApply}
              disabled={applying}
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.flex({ align: 'center', justify: 'center', gap: 2 }),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.gradientDirection('r'),
                cm.gradientFrom({ var: '--video-cta-from' }),
                cm.gradientTo({ var: '--video-cta-to' }),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>auto_awesome</span>
              <span>
                {applying
                  ? t('templateDetail.applying', {}, { defaultValue: 'Creating project…' })
                  : t('templateDetail.apply', {}, { defaultValue: 'Use this template' })}
              </span>
            </button>
            <Link
              to="/templates"
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.flex({ align: 'center', justify: 'center', gap: 2 }),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor({ var: '--video-border-subtle' }),
                cm.when({ on: 'hover' }).borderColor({ var: '--video-cta-from' }, undefined, 40),
                cm.textColor({ var: '--video-text-primary' }),
                cm.transition('colors'),
              )}
            >
              ← {t('common.browseTemplates', {}, { defaultValue: 'Browse templates' })}
            </Link>
          </aside>
        </div>

        {tracks.length > 0 && (
          <section
            className={cm.cn(
              cm.sp('p', 5),
              cm.stack(4),
              cm.cornerRadius('xl'),
              cm.bgColor({ var: '--video-panel-bg' }),
              cm.borderWidth(),
              cm.borderColor({ var: '--video-border-subtle' }),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor({ var: '--video-text-primary' }),
              )}
            >
              {t(
                'templateDetail.tracks',
                {},
                { defaultValue: 'Tracks bundled with this template' },
              )}
            </h3>
            <ol
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(3),
                cm.gap(3),
              )}
              data-mol-id="template-tracks"
            >
              {tracks.map((trk, idx) => (
                <li
                  key={idx}
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.stack(2),
                    cm.cornerRadius('md'),
                    cm.bgColor({ var: '--video-input-bg' }),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--video-border-subtle' }),
                  )}
                >
                  <p
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor({ var: '--video-link' }),
                    )}
                  >
                    {t(
                      'templateDetail.trackNum',
                      { num: idx + 1 },
                      { defaultValue: 'Track 0{{num}}' },
                    )}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor({ var: '--video-text-primary' }),
                    )}
                  >
                    {trk.name ?? `Track ${idx + 1}`}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor({ var: '--video-text-muted-alt' }),
                    )}
                  >
                    {trk.type ?? 'video'}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </RushesLayout>
  )
}

interface RowProps {
  label: string
  value: string
}
function Row({ label, value }: RowProps) {
  const cm = getClassMap()
  return (
    <li className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
      <span
        className={cm.cn(
          cm.fontFamily('mono'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor({ var: '--video-text-dim' }),
        )}
      >
        {label}
      </span>
      <span className={cm.cn(cm.fontFamily('mono'), cm.textColor({ var: '--video-text-primary' }))}>
        {value}
      </span>
    </li>
  )
}

export default TemplateDetail
