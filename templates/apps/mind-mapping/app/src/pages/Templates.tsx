import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface MapTemplate {
  id: string
  owner_id: string | null
  name: string
  description: string
  is_system: boolean
  snapshot: { nodes?: unknown[]; connections?: unknown[] } | string
}

const PALETTES = [
  () =>
    getClassMap().cn(
      getClassMap().gradientFrom('primary'),
      getClassMap().gradientTo('primary-container'),
    ),
  () =>
    getClassMap().cn(
      getClassMap().gradientFrom('tertiary'),
      getClassMap().gradientTo('tertiary-container'),
    ),
  () =>
    getClassMap().cn(
      getClassMap().gradientFrom('secondary'),
      getClassMap().gradientTo('secondary-container'),
    ),
  () =>
    getClassMap().cn(
      getClassMap().gradientFrom('primary-container'),
      getClassMap().gradientTo('tertiary'),
    ),
] as const

const TABS = ['all', 'system', 'mine'] as const
type Tab = (typeof TABS)[number]

const parseSnapshot = (
  snap: MapTemplate['snapshot'],
): { nodes: unknown[]; connections: unknown[] } => {
  const obj = typeof snap === 'string' ? JSON.parse(snap) : snap
  return {
    nodes: Array.isArray(obj?.nodes) ? obj.nodes : [],
    connections: Array.isArray(obj?.connections) ? obj.connections : [],
  }
}

const iconFor = (name: string): string => {
  const lower = name.toLowerCase()
  if (lower.includes('swot')) return 'grid_view'
  if (lower.includes('brainstorm')) return 'lightbulb'
  if (lower.includes('persona')) return 'person'
  if (lower.includes('retro')) return 'history_toggle_off'
  if (lower.includes('journey')) return 'route'
  if (lower.includes('okr') || lower.includes('goal')) return 'flag'
  return 'account_tree'
}

export function Templates() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [templates, setTemplates] = useState<MapTemplate[]>([])
  const [tab, setTab] = useState<Tab>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get<MapTemplate[]>('/templates')
      .then((res) => {
        if (cancelled) return
        setTemplates(res?.data ?? [])
        setError(null)
      })
      .catch(() => {
        if (cancelled) return
        setError(t('templates.loadError', {}, { defaultValue: 'Could not load templates.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const filtered = useMemo(() => {
    if (tab === 'system') return templates.filter((tpl) => tpl.is_system)
    if (tab === 'mine') return templates.filter((tpl) => !tpl.is_system)
    return templates
  }, [templates, tab])

  const tabLabels: Record<Tab, string> = {
    all: t('status.all', {}, { defaultValue: 'All' }),
    system: t('templates.tab.system', {}, { defaultValue: 'Built-in' }),
    mine: t('templates.tab.mine', {}, { defaultValue: 'My templates' }),
  }

  return (
    <div className={cm.stack(8)}>
      <header className={cm.stack(2)}>
        <span
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontWeight('bold'),
            cm.textColor('primary'),
          )}
        >
          {t('templates.eyebrow', {}, { defaultValue: 'Start faster' })}
        </span>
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
            'templates.subtitle',
            {},
            {
              defaultValue:
                'Hand-picked starting points. Pick one — every template is fully editable.',
            },
          )}
        </p>
      </header>

      <div className={cm.cn(cm.flex({ gap: 'sm' }), cm.flexWrap('wrap'))}>
        {TABS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setTab(c)}
            data-mol-id={`templates-tab-${c}`}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              cm.transition('colors'),
              tab === c
                ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                : cm.cn(
                    cm.bgColor('surface-container-low'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                  ),
            )}
          >
            {tabLabels[c]}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('error-container', 30),
            cm.textColor('on-error-container'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
          )}
        >
          {error}
        </div>
      )}

      {loading ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textMuted, cm.textCenter, cm.sp('py', 12))}>
          {t('nav.loadingTemplates', {}, { defaultValue: 'Loading templates…' })}
        </p>
      ) : filtered.length === 0 ? (
        <div
          className={cm.cn(
            cm.sp('p', 12),
            cm.stack(3),
            cm.textCenter,
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <span
            className={cm.cn(
              cm.textSize('3xl'),
              cm.iconGlyphFont,
              cm.textColor('on-surface-variant', 60),
            )}
          >
            collections_bookmark
          </span>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('templates.empty.title', {}, { defaultValue: 'No templates here yet' })}
          </p>
          <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
            {t(
              'templates.empty.body',
              {},
              {
                defaultValue:
                  'Save any map as a template from the editor toolbar to start your library.',
              },
            )}
          </p>
        </div>
      ) : (
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'lg' }),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
          )}
          data-mol-id="templates-grid"
        >
          {filtered.map((tpl, idx) => {
            const palette = PALETTES[idx % PALETTES.length]()
            const summary = parseSnapshot(tpl.snapshot)
            return (
              <Link
                key={tpl.id}
                to={`/templates/${tpl.id}`}
                data-mol-id="templates-card"
                data-template-id={tpl.id}
                className={cm.cn(
                  cm.flex({ direction: 'col' }),
                  cm.cornerRadius('2xl'),
                  cm.overflow('hidden'),
                  cm.bgColor('surface-container-lowest'),
                  cm.shadow('sm'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('all'),
                  cm.duration(200),
                )}
              >
                <div
                  className={cm.cn(
                    cm.h(36),
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.position('relative'),
                    cm.gradientDirection('br'),
                    palette,
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('right', -10),
                      cm.offset('top', -10),
                      cm.w(32),
                      cm.h(32),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface', 15),
                      cm.blur('2xl'),
                    )}
                    aria-hidden
                  />
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(16),
                      cm.h(16),
                      cm.position('relative'),
                      cm.cornerRadius('2xl'),
                      cm.bgColor('surface', 25),
                      cm.backdropBlur('md'),
                      cm.textColor('on-primary'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.textSize('3xl'), cm.iconGlyphFont)}
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      {iconFor(tpl.name)}
                    </span>
                  </span>
                  {tpl.is_system && (
                    <span
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.fontWeight('bold'),
                        cm.position('absolute'),
                        cm.offset('top', 3),
                        cm.offset('right', 3),
                        cm.bgColor('surface', 25),
                        cm.backdropBlur('md'),
                        cm.textColor('on-primary'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.cornerRadius('full'),
                      )}
                    >
                      {t('templates.systemBadge', {}, { defaultValue: 'Built-in' })}
                    </span>
                  )}
                </div>
                <div className={cm.cn(cm.sp('p', 5), cm.stack(2))}>
                  <div className={cm.flex({ justify: 'between', align: 'center' })}>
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
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary-fixed'),
                        cm.textColor('on-primary-fixed'),
                      )}
                    >
                      {t(
                        'templates.nodes',
                        { count: summary.nodes.length },
                        { defaultValue: '{{count}} nodes' },
                      )}
                    </span>
                  </div>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {tpl.description}
                  </p>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default Templates
