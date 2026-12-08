import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { WhiteboardLayout } from '../components/WhiteboardLayout.js'

interface TemplateRow {
  id: string
  name: string
  description?: string
  is_system?: boolean
  user_id?: string | null
  snapshot?: { elements?: unknown[] } | string
}

interface BoardRow {
  id: string
}

const ACCENTS = ['#5b5bf7', '#00c4a8', '#a855f7', '#f97316', '#ec4899', '#84cc16']
function accentForId(id: string): string {
  let h = 0
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return ACCENTS[h % ACCENTS.length]!
}

function elementCount(snapshot: TemplateRow['snapshot']): number {
  if (!snapshot) return 0
  const parsed = typeof snapshot === 'string' ? safeParse(snapshot) : snapshot
  return Array.isArray(parsed?.elements) ? parsed.elements.length : 0
}

function safeParse(s: string): { elements?: unknown[] } | null {
  try {
    return JSON.parse(s) as { elements?: unknown[] }
  } catch (_error) {
    // invalid snapshot JSON; caller treats null as an empty template
    return null
  }
}

export function TemplateDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id = '' } = useParams<{ id: string }>()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [template, setTemplate] = useState<TemplateRow | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [using, setUsing] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const res = await http.get<TemplateRow>(`/api/templates/${id}`)
        if (!cancelled) {
          setTemplate(res.data ?? null)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    if (id) load()
    return () => {
      cancelled = true
    }
  }, [http, id])

  const handleUse = useCallback(async () => {
    if (!template) return
    setUsing(true)
    try {
      const res = await http.post<BoardRow>(`/api/templates/${template.id}/instantiate`, {
        title: template.name,
      })
      if (res.data?.id) {
        track({
          name: 'board.created',
          properties: { board_id: res.data.id, source: 'template', template_id: template.id },
        })
        navigate(`/board/${res.data.id}`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setUsing(false)
    }
  }, [http, navigate, template])

  const handleDelete = useCallback(async () => {
    if (!template || template.is_system) return
    try {
      await http.delete(`/api/templates/${template.id}`)
      navigate('/templates')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }, [http, navigate, template])

  if (loading || !template) {
    return (
      <WhiteboardLayout
        title={t('templateDetail.loading', {}, { defaultValue: 'Loading template…' })!}
      >
        <div className={cm.cn(cm.sp('p', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {error ?? t('templateDetail.loading', {}, { defaultValue: 'Loading template…' })}
        </div>
      </WhiteboardLayout>
    )
  }

  const accent = accentForId(template.id)
  const count = elementCount(template.snapshot)

  return (
    <WhiteboardLayout
      eyebrow={t(
        'templateDetail.eyebrow',
        { kind: template.is_system ? 'Built-in' : 'Custom' },
        { defaultValue: '{{kind}} template' },
      )}
      title={template.name}
      actions={
        <>
          <Link
            to="/templates"
            data-mol-id="template-detail-back"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.bgColor('surface-container'),
              cm.textColor('on-surface'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.transition('colors'),
            )}
          >
            {t('templateDetail.allTemplates', {}, { defaultValue: 'All templates' })}
          </Link>
          {!template.is_system && (
            <button
              type="button"
              data-mol-id="template-detail-delete"
              onClick={handleDelete}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.bgColor('error-container', 40),
                cm.textColor('on-error-container'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.when({ on: 'hover' }).bgColor('error-container', 60),
              )}
            >
              {t('templateDetail.delete', {}, { defaultValue: 'Delete template' })}
            </button>
          )}
          <button
            type="button"
            data-mol-id="template-detail-use"
            onClick={handleUse}
            disabled={using}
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
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>auto_awesome</span>
            {using
              ? t('templateDetail.using', {}, { defaultValue: 'Creating board…' })
              : t('common.usename', {}, { defaultValue: 'Use template' })}
          </button>
        </>
      }
    >
      <div className={cm.cn(cm.grid({ cols: 12, gap: 'lg' }))}>
        <section
          className={cm.cn(
            cm.sp('p', 8),
            cm.columnSpan(8),
            cm.cornerRadius({ rem: 2 }),
            cm.textColor('white'),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
          style={{ background: `linear-gradient(135deg, ${accent} 0%, #1e1e2e 120%)` }}
        >
          <div className={cm.cn(cm.stack(4), cm.position('relative'), cm.zIndex(10))}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 70),
              )}
            >
              {template.is_system
                ? t('templateDetail.systemEyebrow', {}, { defaultValue: 'Curated by the team' })
                : t('templateDetail.userEyebrow', {}, { defaultValue: 'Your saved template' })}
            </span>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.lineHeight({ ratio: 0.95 }),
              )}
            >
              {template.name}
            </h2>
            {template.description && (
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('medium'),
                  cm.maxW('xl'),
                  cm.textColor('white', 85),
                  cm.lineHeight('relaxed'),
                )}
              >
                {template.description}
              </p>
            )}
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.roundedFull,
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.bgColor('surface', 20),
                  cm.backdropBlur('md'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>category</span>
                {t(
                  'templateDetail.elementsCount',
                  { count },
                  { defaultValue: '{{count}} starter elements' },
                )}
              </span>
            </div>
          </div>
        </section>

        <aside className={cm.cn(cm.columnSpan(4), cm.stack(4))}>
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(3),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.shadow('sm'),
            )}
          >
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('common.howItWorks', {}, { defaultValue: 'How it works' })}
            </span>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.lineHeight('relaxed'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'templateDetail.body',
                { count, name: template.name },
                {
                  defaultValue:
                    'Click "Use template" to copy {{count}} starter elements into a brand-new board titled "{{name}}". Edit, share, and run your workshop from there.',
                },
              )}
            </p>
          </div>
        </aside>
      </div>
    </WhiteboardLayout>
  )
}

export default TemplateDetail
