import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Gradient hero card — Cairn's editorial rooflight on Home + Landing.
 * Indigo→amber gradient with frosted-glass meta pill, decorative blurred
 * orbs, inline SVG sparkline of weekly edits, and a 6xl page count.
 *
 * Translated from personal-finance/NetWorthCard.tsx and blog/HeroSection.tsx
 * — same anatomy (large numeric, frosted pill, decorative orbs, sparkline)
 * with editorial typography swapped in for the calm/precise voice.
 */

export interface KnowledgeHeroCardProps {
  /** Total pages across the workspace. */
  pageCount: number
  /** Active contributors over the trailing 30 days. */
  contributorCount: number
  /** Edits per day for the last 7 days, oldest → newest. */
  weeklyEdits: number[]
  /** Workspace name shown in the eyebrow. */
  workspaceName?: string
  /** Last-edited timestamp for the meta pill. */
  lastEditedLabel?: string
}

export function KnowledgeHeroCard({
  pageCount,
  contributorCount,
  weeklyEdits,
  workspaceName,
  lastEditedLabel,
}: KnowledgeHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const max = Math.max(...weeklyEdits, 1)
  const points = weeklyEdits
    .map((v, i) => `${(i / Math.max(weeklyEdits.length - 1, 1)) * 100},${40 - (v / max) * 36}`)
    .join(' ')
  const areaPath = `0,40 ${points} 100,40`

  return (
    <section
      className={cm.cn(
        cm.sp('p', 10),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientVia('primary'),
        cm.gradientTo('secondary'),
        cm.textColor('white'),
        cm.shadow('md'),
      )}
    >
      <div
        className={cm.cn(
          cm.pointerEvents('none'),
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('top', -24),
          cm.h(72),
          cm.w(72),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 15),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.pointerEvents('none'),
          cm.position('absolute'),
          cm.offset('bottom', -32),
          cm.offset('left', -16),
          cm.h(80),
          cm.w(80),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'sm' }),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div className={cm.flex({ align: 'center', gap: 'xs' })}>
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t(
              'knowledgeHeroCard.eyebrow',
              { workspace: workspaceName || 'Workspace' },
              { defaultValue: '{{workspace}} · Knowledge cairn' },
            )}
          </span>
        </div>

        <h1
          className={cm.cn(
            cm.sp('mt', 2),
            cm.textSize('6xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.lineHeight('none'),
          )}
        >
          {pageCount.toLocaleString()}
        </h1>
        <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('medium'), cm.textColor('white', 85))}>
          {t(
            'knowledgeHeroCard.subtitle',
            { contributors: contributorCount },
            {
              defaultValue:
                'Pages stacked across the workspace, tended by {{contributors}} contributors.',
            },
          )}
        </p>

        <div className={cm.cn(cm.sp('mt', 4), cm.flex({ align: 'center', gap: 'md' }))}>
          {lastEditedLabel ? (
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('sm'),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 15),
                cm.backdropBlur('md'),
                cm.fontWeight('medium'),
                cm.textColor('white', 90),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.verticalAlign('middle'),
                  cm.textSize({ px: 14 }),
                  cm.sp('mr', 1),
                )}
              >
                edit_note
              </span>
              {lastEditedLabel}
            </span>
          ) : null}
          <svg viewBox="0 0 100 40" className={cm.cn(cm.h(10), cm.w(40))} aria-hidden="true">
            <polygon points={areaPath} fill="rgba(255,255,255,0.25)" />
            <polyline
              points={points}
              fill="none"
              stroke="white"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    </section>
  )
}
