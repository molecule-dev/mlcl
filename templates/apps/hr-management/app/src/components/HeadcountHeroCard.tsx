/**
 * Gradient hero card — total headcount in 6xl-extrabold, frosted-glass
 * change pill, decorative blurred orbs, and a department breakdown bar
 * list. Used as the dashboard primary hero and mirrored on the marketing
 * landing for visual continuity.
 *
 * Translated from applicant-tracking's PipelineFunnelHero.tsx — itself a
 * translation of personal-finance's NetWorthCard.tsx. Same gradient hero
 * + decorative-orb anatomy.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

export interface DeptEntry {
  name: string
  count: number
  color: string
}

interface HeadcountHeroCardProps {
  total: number
  delta: number
  active: number
  onLeave: number
  departments: DeptEntry[]
  eyebrow?: string
  title?: string
}

export function HeadcountHeroCard({
  total,
  delta,
  active,
  onLeave,
  departments,
  eyebrow,
  title,
}: HeadcountHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const max = Math.max(...departments.map((d) => d.count), 1)
  return (
    <section
      className={cm.cn(
        cm.sp('p', 8),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-container'),
        cm.shadow('md'),
        cm.shadowColor('primary', 20),
      )}
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -20),
          cm.h(80),
          cm.w(80),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
        )}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -16),
          cm.offset('top', -20),
          cm.h(64),
          cm.w(64),
          cm.cornerRadius('full'),
          cm.bgColor('secondary-fixed', 20),
          cm.blur('3xl'),
        )}
      />

      <header
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.flex({ align: 'start', justify: 'between', wrap: 'wrap', gap: 'md' }),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-primary', 70),
            )}
          >
            {eyebrow ?? t('headcountHeroCard.eyebrow', {}, { defaultValue: 'Total headcount' })}
          </p>
          <h2
            className={cm.cn(
              cm.sp('mt', 1),
              cm.textSize('2xl'),
              cm.when({ from: 'md' }).textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-primary'),
            )}
          >
            {title ??
              t(
                'headcountHeroCard.title',
                { appName: APP_NAME },
                { defaultValue: 'People at {{appName}}' },
              )}
          </h2>
          <p
            className={cm.cn(
              cm.sp('mt', 6),
              cm.textSize('6xl'),
              cm.when({ from: 'md' }).textSize('7xl'),
              cm.fontWeight('extrabold'),
              cm.tabularNumbers,
              cm.letterSpacing('tighter'),
              cm.textColor('on-primary'),
            )}
          >
            {total}
          </p>
        </div>

        <div
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.display('inline-flex'),
            cm.alignItems('baseline'),
            cm.gap(2),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.backdropBlur('md'),
            cm.borderWidth(),
            cm.borderColor('surface', undefined, 10),
          )}
        >
          <span
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-primary', 70),
            )}
          >
            {t('headcountHeroCard.deltaLabel', {}, { defaultValue: '30 days' })}
          </span>
          <span
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.tabularNumbers,
              cm.letterSpacing('tight'),
              cm.textColor('on-primary'),
            )}
          >
            {delta >= 0 ? `+${delta}` : `${delta}`}
          </span>
        </div>
      </header>

      <div
        className={cm.cn(
          cm.sp('mt', 6),
          cm.position('relative'),
          cm.zIndex(10),
          cm.display('flex'),
          cm.flexWrap('wrap'),
          cm.alignItems('baseline'),
          cm.columnGap(6),
          cm.rowGap(2),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-primary', 70),
          )}
        >
          {t(
            'headcountHeroCard.activeLabel',
            { count: active },
            { defaultValue: '{{count}} active today' },
          )}
        </span>
        <span
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-primary', 70),
          )}
        >
          {t(
            'headcountHeroCard.onLeaveLabel',
            { count: onLeave },
            { defaultValue: '{{count}} on leave' },
          )}
        </span>
      </div>

      <ul
        className={cm.cn(
          cm.sp('mt', 6),
          cm.position('relative'),
          cm.zIndex(10),
          cm.spaceBetween(3, 'vertical'),
        )}
      >
        {departments.map((d) => (
          <li key={d.name}>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.textSize('sm'),
                cm.sp('mb', 1),
              )}
            >
              <span className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-primary'))}>
                {d.name}
              </span>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.tabularNumbers,
                  cm.textColor('on-primary'),
                )}
              >
                {d.count}
              </span>
            </div>
            <div
              className={cm.cn(
                cm.h(2.5),
                cm.overflow('hidden'),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 15),
              )}
            >
              <div
                className={cm.cn(cm.h('full'), cm.cornerRadius('full'), cm.transition('all'))}
                style={{
                  width: `${(d.count / max) * 100}%`,
                  backgroundColor: d.color,
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
