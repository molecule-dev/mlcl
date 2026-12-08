import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface MapTemplate {
  id: string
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

export function TemplateDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [tpl, setTpl] = useState<MapTemplate | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    http
      .get<MapTemplate>(`/templates/${id}`)
      .then((res) => {
        if (cancelled) return
        setTpl(res?.data ?? null)
        setError(null)
      })
      .catch(() => {
        if (cancelled) return
        setError(
          t('templateDetail.loadError', {}, { defaultValue: 'Could not load this template.' }),
        )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  const summary = useMemo(() => (tpl ? parseSnapshot(tpl.snapshot) : null), [tpl])

  const handleUseTemplate = async () => {
    if (!id) return
    setBusy(true)
    try {
      const res = await http.post<{ id: string }>(`/templates/${id}/instantiate`, {})
      const newId = res?.data?.id
      if (newId) {
        void track({
          name: 'map.created',
          properties: { map_id: newId, source: 'template', template_id: id },
        })
        navigate(`/maps/${newId}`)
      }
    } catch (error) {
      logError('templateDetail.instantiate', error)
      setError(
        t(
          'templateDetail.instantiateError',
          {},
          { defaultValue: 'Could not create a map from this template.' },
        ),
      )
    } finally {
      setBusy(false)
    }
  }

  const palette = PALETTES[0]()

  if (loading) {
    return (
      <div className={cm.cn(cm.stack(8), cm.maxW('4xl'))}>
        <p className={cm.cn(cm.textSize('sm'), cm.textMuted, cm.textCenter, cm.sp('py', 12))}>
          {t('templateDetail.loading', {}, { defaultValue: 'Loading template…' })}
        </p>
      </div>
    )
  }

  if (!tpl) {
    return (
      <div className={cm.cn(cm.stack(6), cm.maxW('3xl'))}>
        <Link
          to="/templates"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textColor('primary'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>arrow_back</span>
          {t('templateDetail.backToTemplates', {}, { defaultValue: 'All templates' })}
        </Link>
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('error-container', 30),
            cm.textColor('on-error-container'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
          )}
        >
          {error || t('templateDetail.notFound', {}, { defaultValue: 'Template not found.' })}
        </div>
      </div>
    )
  }

  return (
    <div className={cm.cn(cm.stack(8), cm.maxW('4xl'))}>
      <Link
        to="/templates"
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textColor('primary'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.when({ on: 'hover' }).textDecoration('underline'),
        )}
      >
        <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>arrow_back</span>
        {t('templateDetail.backToTemplates', {}, { defaultValue: 'All templates' })}
      </Link>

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

      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('on-primary'),
          cm.shadow('xl'),
          cm.gradientDirection('br'),
          palette,
        )}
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
          aria-hidden
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -24),
            cm.offset('top', -24),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
          )}
          aria-hidden
        />
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'lg' }),
            cm.sp('p', 10),
            cm.position('relative'),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.when({ from: 'md' }).alignItems('center'),
            cm.when({ from: 'md' }).justifyContent('between'),
          )}
        >
          <div className={cm.cn(cm.stack(4), cm.maxW('xl'))}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('bold'),
                cm.alignSelf('start'),
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.cornerRadius('full'),
              )}
            >
              <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
                {iconFor(tpl.name)}
              </span>
              {tpl.is_system
                ? t('templateDetail.systemEyebrow', {}, { defaultValue: 'Built-in template' })
                : t('templateDetail.userEyebrow', {}, { defaultValue: 'Your template' })}
            </span>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
              )}
              data-mol-id="template-detail-title"
            >
              {tpl.name}
            </h1>
            {tpl.description && (
              <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-primary', 85))}>
                {tpl.description}
              </p>
            )}
            <div className={cm.flex({ gap: 'sm' })}>
              <button
                type="button"
                onClick={handleUseTemplate}
                disabled={busy || !id}
                data-mol-id="template-detail-use-button"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('on-primary'),
                  cm.textColor('primary'),
                  cm.shadow('md'),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                  cm.transition('transform'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                {busy
                  ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                  : t('templateDetail.useTemplate', {}, { defaultValue: 'Use this template' })}
              </button>
              <Link
                to="/templates"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface', 15),
                  cm.backdropBlur('md'),
                  cm.textColor('on-primary'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 30),
                  cm.when({ on: 'hover' }).bgColor('surface', 25),
                  cm.transition('colors'),
                )}
              >
                {t('templateDetail.browseMore', {}, { defaultValue: 'Browse more' })}
              </Link>
            </div>
          </div>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(28),
              cm.h(28),
              cm.position('relative'),
              cm.cornerRadius('3xl'),
              cm.bgColor('surface', 25),
              cm.backdropBlur('md'),
            )}
          >
            <span
              className={cm.cn(cm.textSize('6xl'), cm.iconGlyphFont, cm.textColor('on-primary'))}
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              {iconFor(tpl.name)}
            </span>
          </span>
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 8),
          cm.stack(4),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.shadow('sm'),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('common.whatYouGet', {}, { defaultValue: 'What you get' })}
        </h2>
        <div
          className={cm.cn(cm.grid({ cols: 1, gap: 'md' }), cm.when({ from: 'sm' }).gridColumns(2))}
        >
          <div
            className={cm.cn(
              cm.sp('p', 4),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 1),
              )}
            >
              {t('templateDetail.nodes', {}, { defaultValue: 'Pre-seeded nodes' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.tabularNumbers,
              )}
            >
              {summary?.nodes.length ?? 0}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.sp('p', 4),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 1),
              )}
            >
              {t('nav.connections', {}, { defaultValue: 'Connections' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.tabularNumbers,
              )}
            >
              {summary?.connections.length ?? 0}
            </p>
          </div>
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'templateDetail.editableHint',
            {},
            {
              defaultValue:
                'Every node and edge is fully editable once you instantiate the template.',
            },
          )}
        </p>
      </section>
    </div>
  )
}

export default TemplateDetail
