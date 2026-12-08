import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Vertical activity feed with a connector line that visually echoes mind-map
 * branches — perfect for the Dendrite voice ("organic", "branching"). Each
 * item is a node on the spine.
 *
 * Translated from project-management's Dashboard activity timeline (the
 * `before:` pseudo-line + 11x11 avatar circles with z-10) — repaletted in
 * Dendrite primary/tertiary so it reads as a branching trunk.
 */

export interface MapActivityItem {
  id: string
  actor: string
  action: string
  target?: string
  ago: string
  icon?: string
  type?: 'edit' | 'comment' | 'share' | 'restore' | 'delete'
}

export interface MapActivityFeedProps {
  title?: string
  items: MapActivityItem[]
  emptyHint?: string
}

const ACTION_ICONS: Record<NonNullable<MapActivityItem['type']>, string> = {
  edit: 'edit_note',
  comment: 'forum',
  share: 'share',
  restore: 'restore',
  delete: 'delete',
}

export function MapActivityFeed({ title, items, emptyHint }: MapActivityFeedProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (items.length === 0) {
    return (
      <div
        className={cm.cn(
          cm.sp('p', 8),
          cm.stack(2),
          cm.textCenter,
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderStyle('dashed'),
          cm.borderColor('outline-variant', undefined, 50),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize('3xl'),
            cm.iconGlyphFont,
            cm.textColor('on-surface-variant', 60),
          )}
        >
          history
        </span>
        <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
          {emptyHint ||
            t(
              'mapActivity.empty',
              {},
              { defaultValue: 'No activity yet — start branching to see updates here.' },
            )}
        </p>
      </div>
    )
  }

  return (
    <section
      className={cm.cn(
        cm.sp('p', 8),
        cm.stack(6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
      )}
    >
      {title && (
        <div className={cm.flex({ justify: 'between', align: 'center' })}>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {title}
          </h2>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.iconGlyphFont,
              cm.textColor('on-surface-variant'),
            )}
          >
            history
          </span>
        </div>
      )}
      <ol
        className={cm.cn(
          cm.position('relative'),
          cm.spaceBetween(6, 'vertical'),
          cm.when({ part: 'before' }).position('absolute'),
          cm.when({ part: 'before' }).offset('left', { rem: 1.35 }),
          cm.when({ part: 'before' }).offset('top', 2),
          cm.when({ part: 'before' }).offset('bottom', 2),
          cm.when({ part: 'before' }).w('px'),
          cm.when({ part: 'before' }).gradientDirection('b'),
          cm.when({ part: 'before' }).gradientFrom('primary', 40),
          cm.when({ part: 'before' }).gradientVia('tertiary', 30),
          cm.when({ part: 'before' }).gradientTo('transparent'),
        )}
      >
        {items.map((item) => {
          const icon = item.icon || (item.type ? ACTION_ICONS[item.type] : 'circle')
          return (
            <li
              key={item.id}
              className={cm.cn(cm.flex({ gap: 'md', align: 'start' }), cm.position('relative'))}
            >
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(11),
                  cm.h(11),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary-fixed'),
                  cm.textColor('primary'),
                  cm.borderWidth(2),
                  cm.borderColor('surface-container-lowest'),
                  cm.zIndex(10),
                  cm.flexShrink(0),
                )}
              >
                <span
                  className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  {icon}
                </span>
              </span>
              <div className={cm.cn(cm.flex1, cm.stack(1))}>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  <span className={cm.cn(cm.textColor('primary'), cm.fontWeight('bold'))}>
                    {item.actor}
                  </span>{' '}
                  <span>{item.action}</span>{' '}
                  {item.target && (
                    <span className={cm.cn(cm.textColor('tertiary'), cm.fontWeight('bold'))}>
                      {item.target}
                    </span>
                  )}
                </p>
                <p
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant', 70),
                  )}
                >
                  {item.ago}
                </p>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

export default MapActivityFeed
