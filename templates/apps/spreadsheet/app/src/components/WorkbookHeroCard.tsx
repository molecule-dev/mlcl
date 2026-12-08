import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface WorkbookHeroCardProps {
  /** Total active workbooks across the workspace. */
  workbookCount: number
  /** Cells touched in the current week (delta vs previous week). */
  cellsThisWeek: number
  cellsDeltaPct: number
  /** Active collaborators in the workspace. */
  activeCollaborators: number
  /** Pending automation runs queued for tonight. */
  pendingAutomations: number
  /** Sparkline points (cells/day for the last 14 days, normalized 0..100). */
  sparklinePoints?: number[]
}

const DEFAULT_SPARK = [42, 55, 48, 60, 58, 72, 65, 78, 70, 82, 76, 88, 84, 92]

function buildSparklinePath(points: number[]): string {
  if (points.length === 0) return ''
  const w = 400
  const h = 100
  const step = w / (points.length - 1)
  const ys = points.map((p) => h - (Math.max(0, Math.min(100, p)) / 100) * (h - 10) - 5)
  let d = `M0,${ys[0].toFixed(1)}`
  for (let i = 1; i < points.length; i++) {
    const x = i * step
    d += ` L${x.toFixed(1)},${ys[i].toFixed(1)}`
  }
  return d
}

/**
 * Gradient hero card — workspace headline metric (active workbooks),
 * frosted-glass delta pill, decorative blurred orbs, inline SVG sparkline.
 *
 * Translated from personal-finance's NetWorthCard.tsx (catalog §1.1).
 * Calcite reframes the metric as "active workbooks" with cell-edit
 * velocity instead of dollar balance.
 */
export function WorkbookHeroCard({
  workbookCount,
  cellsThisWeek,
  cellsDeltaPct,
  activeCollaborators,
  pendingAutomations,
  sparklinePoints = DEFAULT_SPARK,
}: WorkbookHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const linePath = buildSparklinePath(sparklinePoints)
  const fillPath = `${linePath} L400,100 L0,100 Z`
  const deltaSign = cellsDeltaPct >= 0 ? '+' : ''
  const deltaIcon = cellsDeltaPct >= 0 ? 'trending_up' : 'trending_down'

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 10),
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
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.sp('mb', 2),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-primary', 80),
          )}
        >
          {t('workbookHeroCard.eyebrow', {}, { defaultValue: 'Active workbooks · this workspace' })}
        </p>
        <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'md', wrap: 'wrap' }))}>
          <span
            className={cm.cn(
              cm.textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
              cm.tabularNumbers,
            )}
          >
            {workbookCount}
          </span>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              {deltaIcon}
            </span>
            {t(
              'workbookHeroCard.cellsDelta',
              {
                cells: cellsThisWeek.toLocaleString(),
                sign: deltaSign,
                pct: Math.abs(cellsDeltaPct).toFixed(1),
              },
              { defaultValue: '{{cells}} cells · {{sign}}{{pct}}% wk' },
            )}
          </span>
        </div>
        <p
          className={cm.cn(
            cm.sp('mt', 4),
            cm.textSize('sm'),
            cm.textColor('on-primary', 85),
            cm.maxW('md'),
          )}
        >
          {t(
            'workbookHeroCard.subline',
            { collaborators: activeCollaborators, automations: pendingAutomations },
            {
              defaultValue:
                '{{collaborators}} collaborators in flight · {{automations}} automations queued for tonight',
            },
          )}
        </p>
        <div
          className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }), cm.sp('mt', 6))}
        >
          <Link
            to="/workbooks"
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
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              grid_on
            </span>
            {t('workbookHeroCard.openWorkbooks', {}, { defaultValue: 'Open workbooks' })}
          </Link>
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
            {t('common.browseTemplates', {}, { defaultValue: 'Browse templates' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.sp('mt', 8),
          cm.h(24),
          cm.w('full'),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <svg
          className={cm.cn(cm.w('full'), cm.h('full'))}
          viewBox="0 0 400 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d={fillPath} fill="white" opacity="0.18" />
          <path
            d={linePath}
            fill="none"
            stroke="white"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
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
      <div
        className={cm.cn(
          cm.w(20),
          cm.h(20),
          cm.cornerRadius('full'),
          cm.position('absolute'),
          cm.offset('right', 12),
          cm.offset('top', 10),
          cm.bgColor('surface', 20),
          cm.blur('xl'),
        )}
        aria-hidden="true"
      />
    </div>
  )
}
