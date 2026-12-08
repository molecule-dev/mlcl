import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { WhiteboardLayout } from '../components/WhiteboardLayout.js'

interface TemplateRow {
  id: string
  name: string
  description?: string
  is_system?: boolean
  user_id?: string | null
  owner_id?: string | null
  snapshot?: unknown
  created_at?: string
  updated_at?: string
}

interface BoardRow {
  id: string
}

const ACCENTS = [
  '#5b5bf7',
  '#00c4a8',
  '#a855f7',
  '#f97316',
  '#ec4899',
  '#84cc16',
  '#06b6d4',
  '#f43f5e',
]
const ICONS = [
  'pace',
  'mood',
  'route',
  'campaign',
  'rocket_launch',
  'hub',
  'flag',
  'celebration',
  'auto_awesome',
]

function accentForId(id: string): string {
  let h = 0
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return ACCENTS[h % ACCENTS.length]!
}

function iconForId(id: string): string {
  let h = 0
  for (let i = 0; i < id.length; i += 1) h = (h * 17 + id.charCodeAt(i)) >>> 0
  return ICONS[h % ICONS.length]!
}

export function Templates() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<'all' | 'system' | 'mine'>('all')
  const [templates, setTemplates] = useState<TemplateRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const res = await http.get<TemplateRow[]>('/api/templates')
      setTemplates(Array.isArray(res.data) ? res.data : [])
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setTemplates([])
    } finally {
      setLoading(false)
    }
  }, [http])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    if (!showCreate) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowCreate(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [showCreate])

  const visible = useMemo(() => {
    if (filter === 'system') return templates.filter((tpl) => tpl.is_system)
    if (filter === 'mine') return templates.filter((tpl) => !tpl.is_system)
    return templates
  }, [filter, templates])

  const handleCreate = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!name.trim()) return
      setCreating(true)
      try {
        const res = await http.post<TemplateRow>('/api/templates', {
          name: name.trim(),
          description: description.trim(),
          snapshot: { elements: [] },
        })
        if (res.data?.id) {
          setTemplates((prev) => [...prev, res.data])
          setName('')
          setDescription('')
          setShowCreate(false)
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        setCreating(false)
      }
    },
    [description, http, name],
  )

  const handleInstantiate = useCallback(
    async (tpl: TemplateRow) => {
      try {
        const res = await http.post<BoardRow>(`/api/templates/${tpl.id}/instantiate`, {
          title: tpl.name,
        })
        if (res.data?.id) {
          navigate(`/board/${res.data.id}`)
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
      }
    },
    [http, navigate],
  )

  return (
    <WhiteboardLayout
      eyebrow={t('templates.eyebrow', {}, { defaultValue: 'Workshop kits & saved templates' })}
      title={t('nav.templates', {}, { defaultValue: 'Templates' })}
      actions={
        <button
          type="button"
          data-mol-id="templates-new-template"
          onClick={() => setShowCreate(true)}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-hover'),
            cm.textColor('white'),
            cm.cornerRadius('xl'),
            cm.shadow('md'),
            cm.shadowColor('primary', 30),
            cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
            cm.transition('transform'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>add</span>
          {t('templates.createCustom', {}, { defaultValue: 'New custom template' })}
        </button>
      }
    >
      <div className={cm.stack(8)}>
        {error && (
          <div
            role="alert"
            data-mol-id="templates-error"
            className={cm.cn(
              cm.sp('p', 3),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('error-container', 40),
              cm.textColor('on-error-container'),
            )}
          >
            {error}
          </div>
        )}

        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
          {(['all', 'system', 'mine'] as const).map((c) => (
            <button
              key={c}
              type="button"
              data-mol-id={`templates-filter-${c}`}
              onClick={() => setFilter(c)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.cornerRadius('full'),
                cm.transition('colors'),
                filter === c
                  ? cm.cn(cm.bgColor('on-surface'), cm.textColor('surface'))
                  : cm.cn(
                      cm.bgColor('surface-container-low'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                    ),
              )}
            >
              {t(
                `templates.filter.${c}`,
                {},
                {
                  defaultValue: c === 'all' ? 'All' : c === 'system' ? 'Built-in' : 'My templates',
                },
              )}
            </button>
          ))}
        </div>

        {!loading && visible.length === 0 ? (
          <div
            data-mol-id="templates-empty"
            className={cm.cn(
              cm.sp('p', 12),
              cm.textCenter,
              cm.stack(3),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 40 }), cm.textColor('primary'))}
            >
              auto_awesome
            </span>
            <p className={cm.cn(cm.fontWeight('semibold'))}>
              {t('templates.empty.title', {}, { defaultValue: 'No templates yet' })}
            </p>
            <p className={cm.cn(cm.textSize('sm'))}>
              {t(
                'templates.empty.body',
                {},
                {
                  defaultValue:
                    'Create a custom template from any board you own — open the board, save a snapshot, then save it as a reusable template here.',
                },
              )}
            </p>
          </div>
        ) : (
          <div data-mol-id="templates-grid" className={cm.cn(cm.grid({ cols: 4, gap: 'lg' }))}>
            {visible.map((tpl) => {
              const accent = accentForId(tpl.id)
              const icon = iconForId(tpl.id)
              return (
                <article
                  key={tpl.id}
                  data-mol-id={`template-card-${tpl.id}`}
                  className={cm.cn(
                    cm.sp('p', 5),
                    cm.stack(3),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.when({ on: 'hover' }).translateY(-1),
                    cm.transition('transform'),
                  )}
                  style={{ borderTop: `4px solid ${accent}` }}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(11),
                        cm.h(11),
                        cm.roundedFull,
                        cm.textColor('white'),
                      )}
                      style={{ backgroundColor: accent }}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        {icon}
                      </span>
                    </span>
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.cornerRadius('full'),
                        cm.bgColor('surface-container'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {tpl.is_system
                        ? t('templates.systemBadge', {}, { defaultValue: 'Built-in' })
                        : t('templates.userBadge', {}, { defaultValue: 'Yours' })}
                    </span>
                  </div>
                  <Link
                    to={`/templates/${tpl.id}`}
                    data-mol-id={`template-detail-${tpl.id}`}
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                    )}
                  >
                    {tpl.name}
                  </Link>
                  {tpl.description && (
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.lineHeight('relaxed'),
                      )}
                    >
                      {tpl.description}
                    </p>
                  )}
                  <button
                    type="button"
                    data-mol-id={`template-use-${tpl.id}`}
                    onClick={() => handleInstantiate(tpl)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.fontWeight('bold'),
                      cm.textSize('xs'),
                      cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                      cm.cornerRadius('lg'),
                      cm.bgColor('primary'),
                      cm.textColor('white'),
                      cm.when({ on: 'hover' }).opacity(90),
                      cm.sp('mt', 'auto'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>
                      add_circle
                    </span>
                    {t('common.usename', {}, { defaultValue: 'Use template' })}
                  </button>
                </article>
              )
            })}
          </div>
        )}

        {showCreate && (
          <div
            role="presentation"
            data-mol-id="templates-create-modal"
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.position('fixed'),
              cm.inset(0),
              cm.zIndex(50),
              cm.bgColor('foreground', 50),
              cm.backdropBlur('sm'),
            )}
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowCreate(false)
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="templates-create-title"
              className={cm.cn(
                cm.sp('p', 6),
                cm.stack(4),
                cm.w('full'),
                cm.maxW('md'),
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.shadow('2xl'),
              )}
            >
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                <h2
                  id="templates-create-title"
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t('templates.createTitle', {}, { defaultValue: 'Save a custom template' })}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  aria-label={t('common.close', {}, { defaultValue: 'Close' })}
                  className={cm.cn(
                    cm.w(8),
                    cm.h(8),
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.cornerRadius('default'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  )}
                >
                  <span className={cm.cn('material-symbols-outlined')}>close</span>
                </button>
              </div>
              <form onSubmit={handleCreate} className={cm.stack(3)}>
                <label className={cm.stack(1)}>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('templates.nameLabel', {}, { defaultValue: 'Template name' })}
                  </span>
                  <input
                    type="text"
                    required
                    data-mol-id="templates-create-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.textSize('sm'),
                      cm.cornerRadius('xl'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.bgColor('surface-container-low'),
                      cm.when({ on: 'focus' }).bgColor('surface'),
                      cm.when({ on: 'focus' }).ring(2),
                      cm.when({ on: 'focus' }).ringColor('primary', 30),
                      cm.outline('none'),
                    )}
                  />
                </label>
                <label className={cm.stack(1)}>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('form.description', {}, { defaultValue: 'Description' })}
                  </span>
                  <textarea
                    rows={3}
                    data-mol-id="templates-create-description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.textSize('sm'),
                      cm.cornerRadius('xl'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.bgColor('surface-container-low'),
                      cm.when({ on: 'focus' }).bgColor('surface'),
                      cm.when({ on: 'focus' }).ring(2),
                      cm.when({ on: 'focus' }).ringColor('primary', 30),
                      cm.outline('none'),
                    )}
                  />
                </label>
                <button
                  type="submit"
                  disabled={creating || !name.trim()}
                  data-mol-id="templates-create-submit"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.bgColor('primary'),
                    cm.textColor('white'),
                    cm.cornerRadius('xl'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                >
                  {creating
                    ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                    : t('templates.createCta', {}, { defaultValue: 'Save template' })}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </WhiteboardLayout>
  )
}

export default Templates
