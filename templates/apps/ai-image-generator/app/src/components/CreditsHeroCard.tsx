import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

export interface CreditsHeroCardProps {
  /** Remaining generation credits. */
  credits: number
  /** Total credits in the current plan (used to compute the meter). */
  total: number
  /** Plan name shown in the eyebrow. */
  plan: string
  /**
   * Display-formatted date string when credits replenish. `null` for
   * one-shot tiers (free/starter has no recurring grant) — the line is
   * hidden in that case rather than printed as "Plan renews on null".
   */
  renewsOn: string | null
}

/**
 * Headline card for the Dashboard — gradient surface with the active credits
 * count, plan badge, sparkline-style meter and an upgrade CTA. Mirrors the
 * Net-Worth hero shape from the polished sibling but speaks the Reverie
 * dreamscape language.
 */
export function CreditsHeroCard({ credits, total, plan, renewsOn }: CreditsHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const pct = Math.max(0, Math.min(100, Math.round((credits / Math.max(1, total)) * 100)))

  return (
    <article
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between', gap: 'lg' }),
        cm.sp('p', 8),
        cm.minH('full'),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientVia('primary'),
        cm.gradientTo('secondary'),
        cm.textColor('white'),
        cm.shadow('xl'),
        cm.shadowColor('primary', 30),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -20),
          cm.w(80),
          cm.h(80),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 10),
          cm.offset('top', 10),
          cm.w(20),
          cm.h(20),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 20),
          cm.blur('xl'),
          cm.pointerEvents('none'),
        )}
      />

      <div className={cm.flex({ direction: 'col', gap: 'xs' })}>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('white', 70),
          )}
        >
          {t('credits.eyebrow', { plan }, { defaultValue: '{{plan}} plan' })}
        </span>
        <div className={cm.flex({ align: 'baseline', gap: 'sm' })}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('6xl'),
              cm.letterSpacing('tighter'),
              cm.fontFamily('mono'),
            )}
          >
            {credits.toLocaleString()}
          </span>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
              cm.textColor('white'),
            )}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
              token
            </span>
            {t('credits.units', {}, { defaultValue: 'credits left' })}
          </span>
        </div>
        {renewsOn ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 80))}>
            {t(
              'credits.renewsCopy',
              { date: renewsOn },
              { defaultValue: 'Plan renews on {{date}}' },
            )}
          </p>
        ) : null}
      </div>

      <div
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'xs' }),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ justify: 'between' }),
            cm.textSize('xs'),
            cm.textColor('white', 80),
            cm.fontFamily('mono'),
          )}
        >
          <span>{t('credits.usage', { pct }, { defaultValue: '{{pct}}% remaining' })}</span>
          <span>
            {credits.toLocaleString()} / {total.toLocaleString()}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.h(2),
            cm.w('full'),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.h('full'),
              cm.cornerRadius('full'),
              cm.bgColor('surface'),
              cm.shadow({ x: 0, y: 0, blur: 20, color: { rgb: [255, 255, 255], alpha: 0.6 } }),
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}>
        <Link
          to="/settings"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.cornerRadius('full'),
            cm.bgColor('surface'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).bgColor('surface', 90),
            cm.transition('colors'),
          )}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
            bolt
          </span>
          {t('credits.upgrade', {}, { defaultValue: 'Upgrade plan' })}
        </Link>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.textColor('white', 70),
            cm.fontFamily('mono'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          {t(
            'credits.trail',
            { plan, appName: APP_NAME },
            { defaultValue: '{{appName}} · {{plan}} tier' },
          )}
        </span>
      </div>
    </article>
  )
}
