import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface TemplateRow {
  id: string
  owner_id: string | null
  name: string
  description: string
  category: string
  is_system: boolean
  content: { blocks?: Array<{ type: string; text?: string }> } | null
  created_at: string
}

const CATEGORIES: Array<{ key: string; label: string }> = [
  { key: 'all', label: 'All templates' },
  { key: 'writing', label: 'Writing' },
  { key: 'team', label: 'Team' },
  { key: 'engineering', label: 'Engineering' },
  { key: 'personal', label: 'Personal' },
]

export function Templates() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [active, setActive] = useState<string>('all')
  const [templates, setTemplates] = useState<TemplateRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/templates')
      .then((res) => {
        if (cancelled) return
        setTemplates(unwrapList<TemplateRow>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('templates.loadFailed', {}, { defaultValue: 'Could not load templates.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const filtered = useMemo(
    () => (active === 'all' ? templates : templates.filter((tpl) => tpl.category === active)),
    [active, templates],
  )

  const previewOf = (tpl: TemplateRow): string => {
    const blocks = tpl.content?.blocks ?? []
    const para = blocks.find((b) => b.type === 'paragraph' && b.text)
    if (para?.text) return para.text
    return tpl.description
  }

  const onUseTemplate = async (tpl: TemplateRow): Promise<void> => {
    setBusyId(tpl.id)
    try {
      const res = await http.post(`/api/templates/${tpl.id}/instantiate`, {})
      const created = unwrapSingle<{ id: string }>(res)
      if (created?.id) {
        void track({
          name: 'doc.created_from_template',
          properties: { document_id: created.id, template_id: tpl.id },
        })
        navigate(`/doc/${created.id}`)
      }
    } catch (error) {
      logError('templates.useTemplate', error)
      setError(
        t(
          'templates.useFailed',
          {},
          { defaultValue: 'Could not start a document from this template.' },
        ),
      )
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div
      className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(6, 'vertical'))}
      data-testid="templates-root"
    >
      <header className={cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('extrabold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('secondary'),
            )}
          >
            {t('templates.eyebrow', {}, { defaultValue: 'Start with structure' })}
          </p>
          <h1
            className={cm.cn(
              cm.sp('mt', 1),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('nav.templates', {}, { defaultValue: 'Templates' })}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.textSize('lg'),
              cm.italic,
              cm.textColor('on-surface-variant'),
            )}
            style={{ fontFamily: 'Charter, Georgia, serif' }}
          >
            {t(
              'templates.subtitle',
              {},
              { defaultValue: 'Start with a thoughtful structure. Customize endlessly.' },
            )}
          </p>
        </div>
      </header>

      {error ? (
        <div
          className={cm.cn(
            cm.sp('p', 4),
            cm.accentCard({ tone: 'error' }),
            cm.cornerRadius('xl'),
            cm.bgColor('error', 5),
            cm.textSize('sm'),
            cm.textColor('error'),
          )}
        >
          {error}
        </div>
      ) : null}

      <Link
        to="/doc/new"
        className={cm.cn(
          cm.sp('p', 6),
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          'group',
          cm.cornerRadius('2xl'),
          cm.borderWidth(2),
          cm.borderStyle('dashed'),
          cm.borderColor('primary', undefined, 40),
          cm.bgColor('primary', 5),
          cm.transition('colors'),
          cm.when({ on: 'hover' }).bgColor('primary', 10),
        )}
        data-testid="templates-blank"
      >
        <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
          <p className={cm.cn(cm.fontWeight('extrabold'), cm.textColor('on-surface'))}>
            {t('templates.blank.title', {}, { defaultValue: 'Blank document' })}
          </p>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.textSize('sm'),
              cm.italic,
              cm.textColor('on-surface-variant'),
            )}
            style={{ fontFamily: 'Charter, Georgia, serif' }}
          >
            {t(
              'templates.blank.subtitle',
              {},
              { defaultValue: 'A clean page. The cursor begins.' },
            )}
          </p>
        </div>
        <span
          className={cm.cn(
            cm.display('inline-flex'),
            cm.h(12),
            cm.w(12),
            cm.flexShrink(0),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.cornerRadius('xl'),
            cm.bgColor('primary'),
            cm.textColor('white'),
            cm.transition('transform'),
            cm.when({ group: 'hover' }).translateY(-0.5),
          )}
          aria-hidden="true"
        >
          <span className={cm.cn('material-symbols-outlined')}>edit_note</span>
        </span>
      </Link>

      <nav className={cm.flex({ align: 'center', wrap: 'wrap', gap: 'sm' })}>
        {CATEGORIES.map((c) => {
          const isActive = active === c.key
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => setActive(c.key)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('full'),
                cm.transition('colors'),
                isActive
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('white'), cm.shadow('sm'))
                  : cm.cn(
                      cm.bgColor('surface-container'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                    ),
              )}
              data-testid={`templates-cat-${c.key}`}
            >
              {t(`templates.category.${c.key}`, {}, { defaultValue: c.label })}
            </button>
          )
        })}
      </nav>

      {loading ? (
        <p
          className={cm.cn(
            cm.sp('py', 16),
            cm.textAlign('center'),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('templates.loading', {}, { defaultValue: 'Loading templates…' })}
        </p>
      ) : filtered.length === 0 ? (
        <p
          className={cm.cn(
            cm.sp('py', 16),
            cm.textAlign('center'),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
          data-testid="templates-empty"
        >
          {t('templates.empty', {}, { defaultValue: 'No templates in this category yet.' })}
        </p>
      ) : (
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'md' }),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'xl' }).gridColumns(3),
          )}
          data-testid="templates-grid"
        >
          {filtered.map((tpl) => (
            <article
              key={tpl.id}
              className={cm.cn(
                cm.sp('p', 5),
                'group',
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface-container-lowest'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                cm.when({ on: 'hover' }).shadow('md'),
              )}
              data-testid={`templates-item-${tpl.id}`}
            >
              <div
                className={cm.cn(
                  cm.position('relative'),
                  cm.h(32),
                  cm.w('full'),
                  cm.overflow('hidden'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-low'),
                  cm.ring(1),
                  cm.ringColor('outline-variant', 40),
                )}
                aria-hidden="true"
              >
                <div
                  className={cm.cn(
                    cm.h('full'),
                    cm.w('full'),
                    cm.sp('p', 4),
                    cm.textSize({ px: 10 }),
                    cm.lineHeight('tight'),
                    cm.textColor('on-surface-variant', 80),
                  )}
                  style={{ fontFamily: 'Charter, Georgia, serif' }}
                >
                  {previewOf(tpl)}
                </div>
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.pointerEvents('none'),
                    cm.position('absolute'),
                    cm.inset(0, 'x'),
                    cm.offset('bottom', 0),
                    cm.h(12),
                    cm.gradientDirection('t'),
                    cm.gradientFrom('surface-container-low'),
                    cm.gradientTo('transparent'),
                  )}
                />
              </div>
              <div
                className={cm.cn(cm.sp('mt', 4), cm.flex({ align: 'center', justify: 'between' }))}
              >
                <h3
                  className={cm.cn(
                    cm.fontWeight('extrabold'),
                    cm.textColor('on-surface'),
                    cm.when({ group: 'hover' }).textColor('primary'),
                  )}
                >
                  {tpl.name}
                </h3>
                <span
                  className={cm.cn(
                    cm.fontWeight('extrabold'),
                    cm.cornerRadius('full'),
                    cm.bgColor('secondary', 10),
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('secondary'),
                  )}
                >
                  {t(`templates.category.${tpl.category}`, {}, { defaultValue: tpl.category })}
                </span>
              </div>
              <p
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {tpl.description}
              </p>
              <button
                type="button"
                onClick={() => onUseTemplate(tpl)}
                disabled={busyId === tpl.id}
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('extrabold'),
                  cm.textSize('sm'),
                  cm.display('block'),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.textAlign('center'),
                  cm.textColor('white'),
                  cm.shadow('sm'),
                  cm.transition('transform'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
                data-testid={`templates-use-${tpl.id}`}
              >
                {busyId === tpl.id
                  ? t('templates.creating', {}, { defaultValue: 'Creating…' })
                  : t('templates.useTemplate', {}, { defaultValue: 'Use this template' })}
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

export default Templates
