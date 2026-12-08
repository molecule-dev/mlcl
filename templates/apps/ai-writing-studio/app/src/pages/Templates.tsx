import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface TemplateRow {
  id: string
  name: string
  description: string
  category: string
  body_template?: string
  placeholder_vars?: string[]
}

const CATEGORY_ICON: Record<string, string> = {
  newsletter: 'mail',
  essay: 'menu_book',
  marketing: 'rocket_launch',
  review: 'reviews',
  interview: 'record_voice_over',
  changelog: 'history',
  general: 'auto_stories',
}

function previewFromBody(body: string): string {
  if (!body) return ''
  return body
    .replace(/[#*_`>~-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220)
}

function iconFor(category: string): string {
  const key = category.toLowerCase()
  return CATEGORY_ICON[key] ?? 'auto_stories'
}

export function Templates() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [templates, setTemplates] = useState<TemplateRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [activeCategory, setActiveCategory] = useState<string>('all')

  useEffect(() => {
    let cancelled = false
    http
      .get<TemplateRow[]>('/templates')
      .then((res) => {
        if (cancelled) return
        const rows = Array.isArray(res.data) ? res.data : []
        setTemplates(rows)
        setError(null)
      })
      .catch(() => {
        if (cancelled) return
        setTemplates([])
        setError(t('templates.loadError', {}, { defaultValue: 'Could not load templates.' }))
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const tpl of templates ?? []) set.add(String(tpl.category || 'general'))
    return ['all', ...Array.from(set).sort()]
  }, [templates])

  const filtered = (templates ?? []).filter(
    (tpl) => activeCategory === 'all' || String(tpl.category) === activeCategory,
  )

  return (
    <div className={cm.cn(cm.sp('p', 8), cm.bgColor('background'), cm.minH('screen'))}>
      <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}>
        <div
          className={cm.cn(cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }))}
        >
          <div>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.fontFamily('serif'),
                cm.textColor('on-background'),
              )}
            >
              {t('nav.templates', {}, { defaultValue: 'Templates' })}
            </h1>
            <p className={cm.cn(cm.sp('mt', 1), cm.textMuted)}>
              {t(
                'templates.subtitle',
                {},
                {
                  defaultValue:
                    'Start from a battle-tested editorial frame, then make it your own.',
                },
              )}
            </p>
          </div>
        </div>

        {error ? (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('p', 4),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
            )}
          >
            {error}
          </div>
        ) : null}

        {categories.length > 1 ? (
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs', wrap: 'wrap' }))}>
            {categories.map((cat) => {
              const isActive = cat === activeCategory
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  aria-pressed={isActive}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.roundedFull,
                    cm.fontWeight('semibold'),
                    cm.textSize('xs'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.borderWidth(),
                    cm.transition('colors'),
                    isActive
                      ? cm.cn(
                          cm.bgColor('primary'),
                          cm.textColor('white'),
                          cm.borderColor('primary'),
                        )
                      : cm.cn(
                          cm.bgColor('surface'),
                          cm.textColor('on-surface-variant'),
                          cm.borderColor('outline-variant'),
                          cm.when({ on: 'hover' }).borderColor('primary', undefined, 30),
                          cm.when({ on: 'hover' }).textColor('primary'),
                        ),
                  )}
                >
                  {t(`templates.category.${cat}`, {}, { defaultValue: cat })}
                </button>
              )
            })}
          </div>
        ) : null}

        {templates === null ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textMuted, cm.textCenter, cm.sp('py', 12))}>
            {t('templates.loading', {}, { defaultValue: 'Loading templates…' })}
          </p>
        ) : filtered.length === 0 ? (
          <div
            className={cm.cn(
              cm.sp('py', 16),
              cm.textCenter,
              cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize('4xl'),
                cm.textColor('on-surface-variant'),
              )}
              aria-hidden="true"
            >
              auto_stories
            </span>
            <p
              className={cm.cn(cm.textSize('lg'), cm.textMuted, cm.fontFamily('serif'), cm.italic)}
            >
              {t(
                'templates.empty',
                {},
                {
                  defaultValue:
                    'No templates match this filter. System templates seed automatically with the first run.',
                },
              )}
            </p>
          </div>
        ) : (
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {filtered.map((tpl) => {
              const preview = previewFromBody(String(tpl.body_template ?? ''))
              const category = String(tpl.category || 'general')
              return (
                <Link
                  key={tpl.id}
                  to={`/documents/new?template=${encodeURIComponent(tpl.id)}`}
                  className={cm.cn(
                    cm.flex({ direction: 'col' }),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.overflow('hidden'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.when({ on: 'hover' }).shadow('md'),
                    cm.transition('all'),
                    'group',
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.sp('p', 5),
                      cm.h(40),
                      cm.position('relative'),
                      cm.overflow('hidden'),
                      cm.borderWidth(undefined, 'bottom'),
                      cm.borderColor('outline-variant'),
                      cm.bgColor('surface-container-low'),
                    )}
                  >
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textMuted,
                        cm.fontFamily('serif'),
                        cm.italic,
                        cm.lineHeight('relaxed'),
                        cm.lineClamp(5),
                      )}
                    >
                      {preview ||
                        t(
                          'templates.emptyPreview',
                          {},
                          { defaultValue: 'Open this template to see its outline.' },
                        )}
                    </p>
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.inset(0, 'x'),
                        cm.offset('bottom', 0),
                        cm.h(12),
                        cm.gradientDirection('t'),
                        cm.gradientFrom('surface-container-low'),
                        cm.gradientTo('transparent'),
                      )}
                    />
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.roundedFull,
                        cm.fontWeight('bold'),
                        cm.position('absolute'),
                        cm.offset('right', 3),
                        cm.offset('top', 3),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.bgColor('secondary', 15),
                        cm.textColor('secondary-dark'),
                        cm.borderWidth(),
                        cm.borderColor('secondary', undefined, 20),
                      )}
                    >
                      {t(`templates.category.${category}`, {}, { defaultValue: category })}
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.sp('p', 5),
                      cm.flex({ direction: 'col', gap: 'sm' }),
                      cm.flex1,
                    )}
                  >
                    <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textColor('primary'),
                          cm.textSize('base'),
                        )}
                        aria-hidden="true"
                      >
                        {iconFor(category)}
                      </span>
                      <h3
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.fontFamily('serif'),
                          cm.textSize('base'),
                          cm.textColor('on-surface'),
                          cm.when({ group: 'hover' }).textColor('primary'),
                          cm.transition('colors'),
                        )}
                      >
                        {tpl.name}
                      </h3>
                    </div>
                    <p className={cm.cn(cm.textSize('sm'), cm.textMuted, cm.lineHeight('relaxed'))}>
                      {tpl.description ||
                        t(
                          'templates.noDescription',
                          {},
                          { defaultValue: 'No description provided.' },
                        )}
                    </p>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default Templates
export { Templates as TemplatesPage }
