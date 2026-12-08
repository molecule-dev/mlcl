import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { GridPreview } from '../components/GridPreview.js'
import { WorkbenchLayout } from '../components/WorkbenchLayout.js'

const SAMPLE_PREVIEW = {
  columns: [
    { id: 'objective', label: 'Objective', type: 'text' as const, width: 240 },
    { id: 'owner', label: 'Owner', type: 'select' as const, width: 130 },
    { id: 'progress', label: 'Progress', type: 'percent' as const, width: 110 },
    { id: 'target', label: 'Target', type: 'currency' as const, width: 130 },
    { id: 'status', label: 'Status', type: 'select' as const, width: 110 },
  ],
  rows: [
    [
      { display: 'Lift NRR to 115% by Q4', type: 'text' as const },
      { display: 'Aanya', type: 'select' as const, tint: 'violet' as const },
      { display: '78%', type: 'percent' as const, numeric: true },
      { display: '$2.4M', type: 'currency' as const, numeric: true },
      { display: 'On track', type: 'select' as const, tint: 'emerald' as const },
    ],
    [
      { display: 'Reduce ICP CAC to <12 mo', type: 'text' as const },
      { display: 'Mike', type: 'select' as const, tint: 'primary' as const },
      { display: '52%', type: 'percent' as const, numeric: true, selected: true },
      { display: '$840k', type: 'currency' as const, numeric: true },
      { display: 'Watch', type: 'select' as const, tint: 'amber' as const },
    ],
    [
      { display: 'Grow Pro tier expansion 30%', type: 'text' as const },
      { display: 'Rosa', type: 'select' as const, tint: 'rose' as const },
      { display: '94%', type: 'percent' as const, numeric: true },
      { display: '$1.1M', type: 'currency' as const, numeric: true },
      { display: 'Ahead', type: 'select' as const, tint: 'emerald' as const },
    ],
  ],
}

const HIGHLIGHTS = [
  { icon: 'function', label: 'Live formulas', value: 47 },
  { icon: 'view_kanban', label: 'Pre-built views', value: 6 },
  { icon: 'link', label: 'Linked tables', value: 3 },
  { icon: 'bolt', label: 'Automations', value: 4 },
]

export function TemplatePreview() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function instantiate(): Promise<void> {
    if (!id) return
    setBusy(true)
    setError(null)
    try {
      const res = await http.post<{ id: string }>(`/spreadsheet-templates/${id}/instantiate`, {})
      const created = res.data
      if (created?.id) navigate(`/workbooks/${created.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <WorkbenchLayout>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <Link
          to="/templates"
          className={cm.cn(
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          {t('nav.templates', {}, { defaultValue: 'Templates' })}
        </Link>
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
          chevron_right
        </span>
        <span
          className={cm.cn(
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface'),
          )}
        >
          {id || 'tpl_okrs'}
        </span>
      </div>

      <div className={cm.cn(cm.grid({ cols: 12, gap: 'lg' }))}>
        <section
          className={cm.cn(
            cm.flex({ direction: 'col', justify: 'between' }),
            cm.sp('p', 10),
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(8),
            cm.minH({ px: 320 }),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-dark'),
            cm.cornerRadius({ rem: 2 }),
            cm.textColor('on-primary'),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.shadow('xl'),
            cm.shadowColor('primary', 20),
          )}
        >
          <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.3 }),
                cm.textColor('on-primary', 80),
              )}
            >
              {t('templatePreview.eyebrow', {}, { defaultValue: 'Template · Operating Cadence' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mt', 3),
              )}
            >
              {t(
                'templatePreview.headline',
                {},
                { defaultValue: 'OKR Tracker — quarterly cadence' },
              )}
            </h1>
            <p
              className={cm.cn(
                cm.sp('mt', 4),
                cm.textSize('lg'),
                cm.maxW('xl'),
                cm.textColor('on-primary', 90),
              )}
            >
              {t(
                'templatePreview.subhead',
                {},
                {
                  defaultValue:
                    'Linked records to every parent/child objective. Roll-ups update live as teams update progress. Three views (Grid · Kanban · Calendar) ship pre-configured.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }),
                cm.sp('mt', 6),
              )}
            >
              <button
                onClick={instantiate}
                type="button"
                disabled={busy || !id}
                data-testid="use-template"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('primary'),
                  cm.bgColor('surface'),
                  cm.cornerRadius('full'),
                  cm.when({ on: 'hover' }).bgColor('surface', 90),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  content_copy
                </span>
                {busy
                  ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                  : t('templatePreview.useThis', {}, { defaultValue: 'Use this template' })}
              </button>
              {error && (
                <p role="alert" className={cm.cn(cm.textSize('sm'), cm.textColor('rose-200'))}>
                  {error}
                </p>
              )}
              <Link
                to="/templates"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 30),
                  cm.when({ on: 'hover' }).bgColor('surface', 10),
                  cm.transition('colors'),
                )}
              >
                {t('templatePreview.browseMore', {}, { defaultValue: 'Browse more' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>
          </div>
          <div
            className={cm.cn(
              cm.w(80),
              cm.h(80),
              cm.cornerRadius('full'),
              cm.position('absolute'),
              cm.offset('right', -20),
              cm.offset('bottom', -20),
              cm.bgColor('surface', 10),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
        </section>

        <aside
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(4),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.sp('p', 6),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.gap(4),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('extrabold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('templatePreview.includes', {}, { defaultValue: 'What it includes' })}
          </h2>
          <ul className={cm.cn(cm.stack(3))}>
            {HIGHLIGHTS.map((h) => (
              <li key={h.icon} className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(9),
                    cm.h(9),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary-fixed'),
                    cm.textColor('primary'),
                  )}
                  aria-hidden="true"
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>{h.icon}</span>
                </span>
                <span className={cm.cn(cm.flex1)}>
                  <span
                    className={cm.cn(
                      cm.display('block'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(`templatePreview.highlight.${h.icon}`, {}, { defaultValue: h.label })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.display('block'),
                      cm.textSize('2xl'),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                      cm.textColor('on-surface'),
                    )}
                  >
                    {h.value}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <div
            className={cm.cn(
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low'),
              cm.sp('p', 4),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'templatePreview.disclaimer',
              {},
              {
                defaultValue:
                  'Sample data is synthetic — making a copy gives you an empty workbook with the same schema, formulas, and views.',
              },
            )}
          </div>
        </aside>
      </div>

      <section className={cm.cn(cm.stack(3))}>
        <h2
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('templatePreview.previewHeadline', {}, { defaultValue: 'Live preview' })}
        </h2>
        <GridPreview
          {...SAMPLE_PREVIEW}
          formula="=SUMPRODUCT(Progress, Target) / SUM(Target)"
          selectedCellRef="C3"
        />
      </section>
    </WorkbenchLayout>
  )
}

export default TemplatePreview
