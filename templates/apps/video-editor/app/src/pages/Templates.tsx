import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { RushesLayout } from '../components/RushesLayout.js'

interface TemplateRow {
  id: string
  name: string
  description?: string | null
  cover_image_url?: string | null
  category?: string | null
  is_premium?: boolean | null
  project_snapshot?: { width?: number; height?: number; fps?: number; tracks?: unknown[] } | null
  created_at?: string | null
}

const SWATCHES = [
  'linear-gradient(135deg, var(--video-cta-from), var(--video-cta-to))',
  'linear-gradient(135deg, var(--mol-color-info), var(--video-cta-from))',
  'linear-gradient(135deg, var(--mol-color-primary-dark), var(--video-cta-from))',
  'linear-gradient(135deg, var(--video-cta-to), var(--mol-color-warning))',
  'linear-gradient(135deg, var(--mol-color-warning), var(--video-cta-to))',
  'linear-gradient(135deg, var(--mol-color-success), var(--mol-color-info))',
  'linear-gradient(135deg, var(--video-cta-to), var(--video-cta-from))',
  'linear-gradient(135deg, var(--video-timeline-bg), var(--video-cta-from))',
  'linear-gradient(135deg, var(--mol-color-info), var(--mol-color-success))',
]
const ICONS = [
  'movie_creation',
  'theaters',
  'celebration',
  'school',
  'event',
  'live_tv',
  'crop_square',
  'smartphone',
  'favorite',
]

function arrayFrom<T>(res: unknown): T[] {
  const d = (res as { data?: unknown })?.data
  if (Array.isArray(d)) return d as T[]
  if (Array.isArray(res)) return res as T[]
  return []
}

function aspectFromSnapshot(snap?: TemplateRow['project_snapshot']): string {
  const w = snap?.width
  const h = snap?.height
  if (!w || !h) return '16:9'
  if (w === h) return '1:1'
  if (w / h > 16 / 9 + 0.5) return '21:9'
  if (h > w) return '9:16'
  return '16:9'
}

export function Templates() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [templates, setTemplates] = useState<TemplateRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [category, setCategory] = useState<string>('all')

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const res = await http.get('/api/templates')
        if (cancelled) return
        setTemplates(arrayFrom<TemplateRow>(res))
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load templates.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [http])

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const tpl of templates) {
      if (tpl.category) set.add(tpl.category)
    }
    return ['all', ...Array.from(set).sort()]
  }, [templates])

  const filtered = useMemo(() => {
    if (category === 'all') return templates
    return templates.filter((tpl) => (tpl.category ?? '') === category)
  }, [templates, category])

  return (
    <RushesLayout
      title={t('nav.templates', {}, { defaultValue: 'Templates' })}
      breadcrumb="// templates"
    >
      <div className={cm.stack(6)}>
        <header>
          <h2
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('bold'),
              cm.textColor({ var: '--video-text-primary' }),
              cm.letterSpacing('tight'),
            )}
          >
            {t('templates.heading', {}, { defaultValue: 'Start with a template' })}
          </h2>
          <p
            data-mol-id="templates-subtitle"
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 1),
              cm.textColor({ var: '--video-text-muted-alt' }),
            )}
          >
            {loading
              ? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })
              : t(
                  'templates.subhead',
                  { count: templates.length },
                  {
                    defaultValue:
                      '{{count}} results · hand-crafted shells. Apply one and start swapping clips.',
                  },
                )}
          </p>
        </header>

        {error && (
          <p
            role="alert"
            data-mol-id="templates-error"
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor({ var: '--video-error-text' }),
              cm.fontFamily('mono'),
            )}
          >
            {error}
          </p>
        )}

        <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.flexWrap('wrap'))}>
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              data-mol-id={`templates-cat-${c}`}
              aria-pressed={category === c}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.transition('colors'),
                category === c
                  ? cm.cn(
                      cm.bgColor({ var: '--video-cta-from' }, 15),
                      cm.textColor({ var: '--video-link' }),
                      cm.borderColor({ var: '--video-cta-from' }, undefined, 40),
                    )
                  : cm.cn(
                      cm.borderColor({ var: '--video-border-subtle' }),
                      cm.textColor({ var: '--video-text-muted-alt' }),
                      cm
                        .when({ on: 'hover' })
                        .borderColor({ var: '--video-cta-from' }, undefined, 40),
                      cm.when({ on: 'hover' }).textColor({ var: '--video-link' }),
                    ),
              )}
            >
              {c}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div
            data-mol-id="templates-empty"
            className={cm.cn(
              cm.sp('p', 12),
              cm.textCenter,
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor({ var: '--video-border-subtle' }),
              cm.bgColor({ var: '--video-panel-bg' }, 40),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize('5xl'),
                cm.textColor({ var: '--video-text-dim' }),
              )}
            >
              auto_awesome
            </span>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 4),
                cm.textColor({ var: '--video-text-muted-alt' }),
              )}
            >
              {templates.length === 0
                ? t('templates.empty', {}, { defaultValue: 'No templates available yet.' })
                : t(
                    'templates.emptyFiltered',
                    {},
                    { defaultValue: 'No templates match this category.' },
                  )}
            </p>
          </div>
        ) : (
          <div
            data-mol-id="templates-grid"
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
              cm.when({ from: 'xl' }).gridColumns(4),
              cm.gap(4),
            )}
          >
            {filtered.map((tpl, idx) => {
              const swatch = SWATCHES[idx % SWATCHES.length]
              const icon = ICONS[idx % ICONS.length]
              const aspect = aspectFromSnapshot(tpl.project_snapshot ?? undefined)
              return (
                <Link
                  key={tpl.id}
                  to={`/templates/${tpl.id}`}
                  data-mol-id={`template-${tpl.id}`}
                  className={cm.cn(
                    'group',
                    cm.display('block'),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--video-border-subtle' }),
                    cm.bgColor({ var: '--video-panel-bg' }),
                    cm.overflow('hidden'),
                    cm
                      .when({ on: 'hover' })
                      .borderColor({ var: '--video-cta-from' }, undefined, 50),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.when({ on: 'hover' }).shadow({
                      x: 0,
                      y: 8,
                      blur: 30,
                      spread: -10,
                      color: { var: '--video-cta-from' },
                      alpha: 55,
                    }),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.position('relative'),
                      cm.aspectRatio('video'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                    style={{ background: swatch }}
                  >
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.inset(0),
                        cm.appStyle('editor-dot-grid-20'),
                        cm.opacity(50),
                      )}
                    />
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textColor('white', 80),
                        cm.textSize({ px: 44 }),
                        cm.when({ group: 'hover' }).scale(110),
                        cm.transition('transform'),
                        cm.duration(500),
                      )}
                    >
                      {icon}
                    </span>
                    <span
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('top', 2),
                        cm.offset('left', 2),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 9 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('white', 90),
                        cm.bgColor('foreground', 40),
                        cm.backdropBlur(),
                        cm.sp('px', 1.5),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('default'),
                      )}
                    >
                      {aspect}
                    </span>
                    {tpl.is_premium && (
                      <span
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('bottom', 2),
                          cm.offset('right', 2),
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 9 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('white'),
                          cm.bgColor({ var: '--video-link-hover' }, 90),
                          cm.backdropBlur(),
                          cm.sp('px', 1.5),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('default'),
                        )}
                      >
                        {t('templates.premium', {}, { defaultValue: 'Premium' })}
                      </span>
                    )}
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.inset(0),
                        cm.gradientDirection('t'),
                        cm.gradientFrom({ var: '--video-panel-bg' }),
                        cm.gradientVia('transparent'),
                        cm.gradientTo('transparent'),
                      )}
                    />
                  </div>
                  <div className={cm.cn(cm.sp('p', 4), cm.stack(2))}>
                    <h3
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor({ var: '--video-text-primary' }),
                        cm.textTruncate,
                        cm.when({ group: 'hover' }).textColor({ var: '--video-link' }),
                        cm.transition('colors'),
                      )}
                    >
                      {tpl.name}
                    </h3>
                    {tpl.description && (
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor({ var: '--video-text-muted-alt' }),
                          cm.lineClamp(2),
                        )}
                      >
                        {tpl.description}
                      </p>
                    )}
                    <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                      <span
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.textColor({ var: '--video-link' }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                      >
                        {tpl.category ?? 'general'}
                      </span>
                      <span
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.textColor({ var: '--video-text-dim' }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                      >
                        {tpl.project_snapshot?.fps ?? 30}fps
                      </span>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </RushesLayout>
  )
}

export default Templates
