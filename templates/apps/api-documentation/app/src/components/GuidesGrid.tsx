import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Guide {
  key: string
  title: string
  body: string
  icon: string
  href: string
  /** Optional reading-time minutes. */
  readingMins?: number
  /** Tag tint group: stable / beta / experimental. */
  status?: 'stable' | 'beta' | 'experimental'
}

interface GuidesGridProps {
  guides: ReadonlyArray<Guide>
}

const STATUS_PILL: Record<NonNullable<Guide['status']>, string> = {
  get stable() {
    return getClassMap().cn(
      getClassMap().bgColor('emerald-500', 15),
      getClassMap().textColor('emerald-400'),
    )
  },
  get beta() {
    return getClassMap().cn(
      getClassMap().bgColor('amber-500', 15),
      getClassMap().textColor('amber-400'),
    )
  },
  get experimental() {
    return getClassMap().cn(
      getClassMap().bgColor('violet-500', 15),
      getClassMap().textColor('violet-400'),
    )
  },
}

const ICON_TINT = [
  () => getClassMap().textColor('success'),
  () => getClassMap().textColor('blue-500'),
  () => getClassMap().textColor('violet-500'),
  () => getClassMap().textColor('warning'),
  () => getClassMap().textColor('cyan-500'),
  () => getClassMap().textColor('pink-500'),
]

/**
 * Card grid of guide tiles — large icon-chip in dev-tools tint, bold
 * title, body, status pill, reading-time meta. Translated from
 * lms's CourseCard / ai-chatbot-builder's IntegrationCard pattern.
 */
export function GuidesGrid({ guides }: GuidesGridProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  if (guides.length === 0) return null

  return (
    <div
      className={cm.cn(
        cm.grid({ gap: 'lg' }),
        cm.gridColumns(1),
        cm.when({ from: 'sm' }).gridColumns(2),
        cm.when({ from: 'lg' }).gridColumns(3),
      )}
    >
      {guides.map((g, i) => (
        <Link
          key={g.key}
          to={g.href}
          className={cm.cn(
            'group',
            cm.display('block'),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.sp('p', 6),
            cm.when({ on: 'hover' }).shadow('2xl'),
            cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
            cm.transition('all'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <div
            className={cm.cn(
              cm.display('inline-flex'),
              cm.sp('p', 3),
              cm.bgColor('surface'),
              cm.cornerRadius('xl'),
              cm.shadow('sm'),
              cm.when({ group: 'hover' }).scale(110),
              cm.transition('transform'),
              ICON_TINT[i % ICON_TINT.length](),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))} aria-hidden="true">
              {g.icon}
            </span>
          </div>
          <div
            className={cm.cn(
              cm.sp('mt', 5),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.flexWrap('wrap'),
            )}
          >
            {g.status && (
              <span
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 9 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontFamily('mono'),
                  STATUS_PILL[g.status],
                )}
              >
                {g.status}
              </span>
            )}
            {g.readingMins && (
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'guidesGrid.readingMins',
                  { mins: g.readingMins },
                  { defaultValue: '{{mins}} min read' },
                )}
              </span>
            )}
          </div>
          <h3
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.sp('mt', 2),
              cm.when({ group: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {g.title}
          </h3>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
              cm.sp('mt', 2),
              cm.lineClamp(3),
            )}
          >
            {g.body}
          </p>
        </Link>
      ))}
    </div>
  )
}
