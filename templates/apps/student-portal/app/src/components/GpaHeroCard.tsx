import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface GpaResponse {
  gpa: number
  percent?: number
  count: number
}

interface ScheduleEntryRaw {
  weekday?: number | null
}

export interface GpaHeroCardProps {
  gpa?: string
  gpaScale?: string
  changeLabel?: string
  trendDirection?: 'up' | 'flat' | 'down'
  termLabel?: string
  classesToday?: number
}

/**
 * Gradient hero card showing the live GPA fetched from
 * `/api/grades/gpa`. The GPA value drives the headline number; the
 * accompanying caption ("N classes today") is sourced from
 * `/api/schedule/today`.
 */
export function GpaHeroCard(props: GpaHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [gpa, setGpa] = useState<number | null>(null)
  const [classesToday, setClassesToday] = useState<number>(0)
  // Static-demo usage (marketing pages pass `gpa`/`classesToday` props) must
  // NOT hit the API: on a public page those calls run unauthenticated and
  // every visit logs two 401 console errors.
  const needsLiveGpa = props.gpa == null
  const needsLiveClasses = props.classesToday == null

  useEffect(() => {
    if (!needsLiveGpa && !needsLiveClasses) return
    let cancelled = false
    Promise.all([
      needsLiveGpa
        ? http.get('/api/grades/gpa').then((r) => unwrapSingle<GpaResponse>(r))
        : Promise.resolve(null),
      needsLiveClasses
        ? http.get('/api/schedule/today').then((r) => unwrapList<ScheduleEntryRaw>(r))
        : Promise.resolve(null),
    ])
      .then(([g, s]) => {
        if (cancelled) return
        if (g) setGpa(g.gpa)
        if (s) setClassesToday(s.length)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [http, needsLiveGpa, needsLiveClasses])

  const gpaText = props.gpa ?? (gpa != null ? gpa.toFixed(2) : '—')
  const trendIcon =
    props.trendDirection === 'down'
      ? 'trending_down'
      : props.trendDirection === 'flat'
        ? 'trending_flat'
        : 'trending_up'

  return (
    <div
      data-mol-id="gpa-hero-card"
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 10),
        cm.minH({ px: 320 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-container'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('on-primary'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.sp('mb', 2),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-primary', 80),
          )}
        >
          {t(
            'gpaHeroCard.eyebrow',
            { term: props.termLabel ?? 'Spring' },
            { defaultValue: '{{term}} term GPA' },
          )}
        </p>
        <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'md' }))}>
          <span
            data-mol-id="gpa-hero-value"
            className={cm.cn(
              cm.textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
              cm.tabularNumbers,
            )}
          >
            {gpaText}
          </span>
          <span
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('medium'),
              cm.textColor('on-primary', 70),
            )}
          >
            {props.gpaScale ?? '/ 4.0'}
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
            <span
              className={cm.cn('material-symbols-outlined', cm.textSize('sm'))}
              aria-hidden="true"
            >
              {trendIcon}
            </span>
            {t(
              'gpaHeroCard.change',
              { delta: props.changeLabel ?? '+0.14' },
              { defaultValue: '{{delta}}' },
            )}
          </span>
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 3), cm.textColor('on-primary', 80))}>
          {t(
            'gpaHeroCard.summary',
            { count: props.classesToday ?? classesToday },
            { defaultValue: '{{count}} classes today' },
          )}
        </p>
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
        >
          <path
            d="M0,75 Q50,68 100,55 T200,40 T300,30 T400,18 L400,100 L0,100 Z"
            fill="white"
            opacity="0.25"
          />
          <path
            d="M0,75 Q50,68 100,55 T200,40 T300,30 T400,18"
            fill="none"
            stroke="white"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      </div>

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
          cm.bgColor('primary-fixed', 30),
          cm.blur('xl'),
        )}
      />
    </div>
  )
}

export default GpaHeroCard
