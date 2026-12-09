/**
 * Gradient hero card showing pipeline funnel — stages with tabular-num
 * counts and proportional bars in stage colors. Frosted-glass total pill,
 * decorative blurred orbs.
 *
 * Translated from personal-finance's NetWorthCard.tsx — same gradient hero
 * + decorative-orb anatomy, with bar list instead of sparkline.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface FunnelEntry {
  stage: string
  count: number
  color: string
}

interface PipelineFunnelHeroProps {
  title: string
  subtitle: string
  funnel: FunnelEntry[]
}

export function PipelineFunnelHero({ title, subtitle, funnel }: PipelineFunnelHeroProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const total = funnel.reduce((acc, f) => acc + f.count, 0)
  const max = Math.max(...funnel.map((f) => f.count), 1)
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
            {subtitle}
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
            {title}
          </h2>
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
            {t('pipelineFunnelHero.totalLabel', {}, { defaultValue: 'In motion' })}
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
            {total}
          </span>
        </div>
      </header>
      <ul
        className={cm.cn(
          cm.sp('mt', 6),
          cm.position('relative'),
          cm.zIndex(10),
          cm.spaceBetween(3, 'vertical'),
        )}
      >
        {funnel.map((f) => (
          <li key={f.stage}>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.textSize('sm'),
                cm.sp('mb', 1),
              )}
            >
              <span className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-primary'))}>
                {f.stage}
              </span>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.tabularNumbers,
                  cm.textColor('on-primary'),
                )}
              >
                {f.count}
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
                  width: `${(f.count / max) * 100}%`,
                  backgroundColor: f.color,
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
