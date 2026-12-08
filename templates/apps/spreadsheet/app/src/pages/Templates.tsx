import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { WorkbenchLayout } from '../components/WorkbenchLayout.js'

interface TemplateRow {
  id: string
  owner_id: string | null
  name: string
  description: string | null
  category: string | null
  is_system: boolean
  snapshot: Record<string, unknown>
  updated_at: string
}

const CATEGORY_TINT: Record<string, { ring: string; chip: string; text: string; glyph: string }> = {
  finance: {
    get ring() {
      return getClassMap().borderColor('emerald-500')
    },
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('emerald-500', 15),
        getClassMap().textColor('success'),
      )
    },
    get text() {
      return getClassMap().textColor('success')
    },
    glyph: 'trending_up',
  },
  ops: {
    get ring() {
      return getClassMap().borderColor('amber-500')
    },
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('amber-500', 15),
        getClassMap().textColor('warning'),
      )
    },
    get text() {
      return getClassMap().textColor('warning')
    },
    glyph: 'crisis_alert',
  },
  people: {
    get ring() {
      return getClassMap().borderColor('violet-500')
    },
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('violet-500', 15),
        getClassMap().textColor('violet-600'),
        getClassMap().when({ dark: true }).textColor('violet-300'),
      )
    },
    get text() {
      return getClassMap().textColor('violet-600')
    },
    glyph: 'flag',
  },
  product: {
    get ring() {
      return getClassMap().borderColor('primary')
    },
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-fixed'),
        getClassMap().textColor('primary'),
      )
    },
    get text() {
      return getClassMap().textColor('primary')
    },
    glyph: 'inventory_2',
  },
  marketing: {
    get ring() {
      return getClassMap().borderColor('pink-500')
    },
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('pink-500', 15),
        getClassMap().textColor('pink-600'),
        getClassMap().when({ dark: true }).textColor('pink-300'),
      )
    },
    get text() {
      return getClassMap().textColor('pink-600')
    },
    glyph: 'campaign',
  },
  other: {
    get ring() {
      return getClassMap().borderColor('outline-variant')
    },
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-container-high'),
        getClassMap().textColor('on-surface-variant'),
      )
    },
    get text() {
      return getClassMap().textColor('on-surface-variant')
    },
    glyph: 'grid_on',
  },
}

function tintFor(category: string | null) {
  return CATEGORY_TINT[(category ?? 'other').toLowerCase()] ?? CATEGORY_TINT.other!
}

interface FilterChip {
  id: 'all' | 'mine' | 'system'
  label: string
}

const FILTERS: FilterChip[] = [
  { id: 'all', label: 'All' },
  { id: 'system', label: 'System' },
  { id: 'mine', label: 'Mine' },
]

export function Templates() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [items, setItems] = useState<TemplateRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<FilterChip['id']>('all')
  const [creating, setCreating] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const [systemRes, mineRes] = await Promise.all([
          http.get<TemplateRow[]>('/spreadsheet-templates?system=true'),
          http.get<TemplateRow[]>('/spreadsheet-templates'),
        ])
        if (cancelled) return
        const map = new Map<string, TemplateRow>()
        for (const tpl of [
          ...(Array.isArray(systemRes.data) ? systemRes.data : []),
          ...(Array.isArray(mineRes.data) ? mineRes.data : []),
        ]) {
          map.set(tpl.id, tpl)
        }
        setItems(Array.from(map.values()))
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [http])

  const visible = useMemo(
    () =>
      items.filter((tpl) => {
        if (filter === 'system') return tpl.is_system
        if (filter === 'mine') return !tpl.is_system
        return true
      }),
    [items, filter],
  )

  async function instantiate(tpl: TemplateRow) {
    setCreating(tpl.id)
    setError(null)
    try {
      const title = `${tpl.name} — copy`
      const res = await http.post<{ id: string; title: string }>(
        `/spreadsheet-templates/${tpl.id}/instantiate`,
        { title },
      )
      const created = res.data
      if (created?.id) {
        track({
          name: 'template.instantiated',
          properties: { template_id: tpl.id, workbook_id: created.id },
        })
        navigate(`/workbooks/${created.id}`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setCreating(null)
    }
  }

  return (
    <WorkbenchLayout>
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.25 }),
            cm.fontWeight('bold'),
            cm.textColor('primary'),
          )}
        >
          {t('templates.eyebrow', {}, { defaultValue: 'Curated by analysts who use them daily' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('nav.templates', {}, { defaultValue: 'Templates' })}
        </h1>
        <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}>
          {t(
            'templates.subhead',
            {},
            {
              defaultValue:
                'Battle-tested workbooks. Every formula and view preserved. Click any tile to spin a new copy you own.',
            },
          )}
        </p>
      </div>

      <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs', wrap: 'wrap' }))}>
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              cm.transition('colors'),
              filter === f.id
                ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.shadow('sm'))
                : cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                  ),
            )}
          >
            {t(`templates.filter.${f.id}`, {}, { defaultValue: f.label })}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('2xl'),
            cm.textSize('sm'),
            cm.bgColor('error-container', 40),
            cm.textColor('error'),
          )}
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('templates.loading', {}, { defaultValue: 'Loading templates…' })}
        </div>
      ) : visible.length === 0 ? (
        <div className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.stack(3))}>
          <p
            className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.textColor('on-surface'))}
          >
            {items.length === 0
              ? t('templates.empty.headline', {}, { defaultValue: 'No templates yet.' })
              : t('templates.emptyFilter', {}, { defaultValue: 'Nothing matches this filter.' })}
          </p>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'templates.empty.hint',
              {},
              {
                defaultValue:
                  'Save any workbook as a template from its options menu, or browse the system gallery once it’s seeded.',
              },
            )}
          </p>
          <Link
            to="/workbooks"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.cornerRadius('full'),
              cm.bgColor('primary-fixed'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.alignSelf('center'),
            )}
          >
            {t('templates.empty.cta', {}, { defaultValue: 'Back to workbooks' })}
          </Link>
        </div>
      ) : (
        <div className={cm.cn(cm.grid({ cols: 3, gap: 'lg' }))}>
          {visible.map((tpl) => {
            const tint = tintFor(tpl.category)
            const busy = creating === tpl.id
            return (
              <article
                key={tpl.id}
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 'md' }),
                  cm.sp('p', 6),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(4, 'top'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).translateY(-1),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('all'),
                  cm.duration(300),
                  cm.position('relative'),
                  cm.overflow('hidden'),
                  tint.ring,
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(11),
                      cm.h(11),
                      cm.cornerRadius('xl'),
                      cm.textSize('xl'),
                      tint.chip,
                    )}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined">{tint.glyph}</span>
                  </span>
                  {tpl.is_system && (
                    <span
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.cornerRadius('full'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.bgColor('warning-light'),
                        cm.textColor('warning'),
                      )}
                    >
                      {t('templates.system', {}, { defaultValue: 'System' })}
                    </span>
                  )}
                </div>
                <div>
                  <h3
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {tpl.name}
                  </h3>
                  {tpl.description && (
                    <p
                      className={cm.cn(
                        cm.sp('mt', 1),
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.lineHeight('relaxed'),
                      )}
                    >
                      {tpl.description}
                    </p>
                  )}
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mt', 'auto'),
                    cm.sp('pt', 3),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 40),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      tint.text,
                    )}
                  >
                    {t(
                      `templates.category.${tpl.category ?? 'other'}`,
                      {},
                      { defaultValue: tpl.category ?? 'other' },
                    )}
                  </span>
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                    <Link
                      to={`/templates/${tpl.id}`}
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 2),
                        cm.sp('my', -2),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).textColor('primary'),
                        cm.transition('colors'),
                      )}
                    >
                      {t('templates.preview', {}, { defaultValue: 'Preview' })}
                    </Link>
                    <button
                      type="button"
                      onClick={() => instantiate(tpl)}
                      disabled={busy}
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(1),
                        cm.sp('px', 3),
                        cm.sp('py', 1.5),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-primary'),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary'),
                        cm.when({ on: 'hover' }).bgColor('primary-dark'),
                        cm.transition('colors'),
                        cm.when({ on: 'disabled' }).opacity(50),
                      )}
                    >
                      {busy
                        ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                        : t('common.usename', {}, { defaultValue: 'Use template' })}
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </WorkbenchLayout>
  )
}

export default Templates
