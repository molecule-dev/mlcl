import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Meridian Dashboard hero — clinical-teal gradient surface with the
 * patient's headline status, a chip strip of latest vital signs
 * (clinical font, in-range / abnormal / critical state colour), and a
 * decorative heartbeat polyline.
 *
 * Translated from telemedicine's PatientVitalsHero.tsx + medication-
 * reminder's TodayHeroCard.tsx — gradient hero shape, decorative orbs,
 * and frosted-glass status pill come from those siblings; the vitals
 * chip strip is recoloured to Meridian's clinical-status palette and
 * uses tabular-nums + SF Mono for the numeric values, per DESIGN.md
 * "Lab values and vitals MUST use SF Mono clinical font with
 * tabular-nums".
 */
export type VitalState = 'normal' | 'abnormal' | 'critical' | 'caution'

export interface VitalChip {
  label: string
  value: string
  unit: string
  state: VitalState
}

export interface VitalsHeroCardProps {
  /** Patient's first name (or display name). */
  patientName?: string
  /** Latest vitals to feature in the chip strip (max 6 shown). */
  vitals: ReadonlyArray<VitalChip>
  /** Active conditions count. */
  conditionsCount: number
  /** Active medications count. */
  medicationsCount: number
  /** Number of unread alerts (abnormal labs, refills due, sharing requests). */
  alertsCount: number
  /** Display label for the recorded date, e.g. "Today, April 29". */
  recordedLabel: string
}

const STATE_BG: Record<VitalState, string> = {
  normal: 'rgba(16, 163, 74, 0.18)',
  abnormal: 'rgba(220, 38, 38, 0.20)',
  critical: 'rgba(220, 38, 38, 0.30)',
  caution: 'rgba(217, 119, 6, 0.20)',
}

const STATE_TEXT: Record<VitalState, string> = {
  normal: '#86efac',
  abnormal: '#fca5a5',
  critical: '#fecaca',
  caution: '#fcd34d',
}

export function VitalsHeroCard({
  patientName,
  vitals,
  conditionsCount,
  medicationsCount,
  alertsCount,
  recordedLabel,
}: VitalsHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  // Time-of-day greeting, matching the design's "Good morning, Elena" hero.
  const hour = new Date().getHours()
  const greetingKey =
    hour < 12
      ? 'vitalsHeroCard.greetingMorning'
      : hour < 18
        ? 'vitalsHeroCard.greetingAfternoon'
        : 'vitalsHeroCard.greetingEvening'
  const greetingDefault =
    hour < 12
      ? 'Good morning, {{name}}'
      : hour < 18
        ? 'Good afternoon, {{name}}'
        : 'Good evening, {{name}}'

  return (
    <section
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 10),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.shadow('2xl'),
        cm.shadowColor('on-surface', 10),
      )}
      style={{ backgroundColor: 'var(--color-hero-bg)', minHeight: '380px' }}
    >
      <div
        className={cm.cn(cm.position('absolute'), cm.inset(0))}
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 35%, rgba(13, 148, 136, 0.50) 0%, transparent 35%),' +
            'radial-gradient(circle at 70% 25%, rgba(99, 102, 241, 0.30) 0%, transparent 30%),' +
            'radial-gradient(circle at 85% 70%, rgba(20, 184, 166, 0.30) 0%, transparent 32%),' +
            'linear-gradient(135deg, var(--color-hero-bg) 0%, var(--color-hero-bg-gradient-end) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Heartbeat polyline */}
      <svg
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', 0),
          cm.offset('right', 0),
          cm.offset('top', '1/2'),
          cm.w('full'),
          cm.opacity(25),
          cm.translateY('-1/2'),
        )}
        height="80"
        viewBox="0 0 800 80"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0,40 L120,40 L140,40 L150,20 L160,60 L170,10 L180,60 L195,40 L320,40 L340,40 L350,20 L360,60 L370,10 L380,60 L395,40 L520,40 L540,40 L550,20 L560,60 L570,10 L580,60 L595,40 L800,40"
          stroke="var(--mol-color-primary-light)"
          strokeWidth="2"
          fill="none"
        />
      </svg>

      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.cornerRadius('full'),
          cm.bgColor('teal-500', 20),
          cm.blur('3xl'),
          cm.offset('right', -24),
          cm.offset('bottom', -24),
          cm.w(72),
          cm.h(72),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 12),
          cm.offset('top', 12),
          cm.cornerRadius('full'),
          cm.bgColor('emerald-400', 30),
          cm.blur('2xl'),
          cm.w(20),
          cm.h(20),
        )}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.flex({ direction: 'col', justify: 'between' }),
          cm.h('full'),
        )}
      >
        <div className={cm.flex({ align: 'center', justify: 'between' })}>
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <span
              className={cm.cn(cm.position('relative'), cm.display('flex'), cm.h(3), cm.w(3))}
              aria-hidden="true"
            >
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.display('inline-flex'),
                  cm.h('full'),
                  cm.w('full'),
                  cm.cornerRadius('full'),
                  cm.bgColor('emerald-400'),
                  cm.opacity(75),
                  cm.animation('ping'),
                )}
              />
              <span
                className={cm.cn(
                  cm.position('relative'),
                  cm.display('inline-flex'),
                  cm.cornerRadius('full'),
                  cm.h(3),
                  cm.w(3),
                  cm.bgColor('emerald-400'),
                )}
              />
            </span>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('emerald-300'),
              )}
            >
              {t(
                'vitalsHeroCard.liveLabel',
                { date: recordedLabel },
                { defaultValue: 'Encrypted · {{date}}' },
              )}
            </span>
          </div>
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('full'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('surface', 10),
              cm.backdropBlur('md'),
              cm.textColor('white', 80),
            )}
          >
            {t('vitalsHeroCard.compliance', {}, { defaultValue: 'HIPAA · end-to-end' })}
          </span>
        </div>

        <div className={cm.sp('mt', 6)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('teal-300', 90),
              cm.sp('mb', 2),
            )}
          >
            {t('vitalsHeroCard.eyebrow', {}, { defaultValue: 'Your health summary' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight('tight'),
            )}
          >
            {patientName
              ? t(greetingKey, { name: patientName }, { defaultValue: greetingDefault })
              : t('auth.login.signInTitle', {}, { defaultValue: 'Welcome back' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.when({ from: 'md' }).textSize('base'),
              cm.textColor('white', 85),
              cm.sp('mt', 2),
              cm.maxW('lg'),
            )}
          >
            {t(
              'vitalsHeroCard.subline',
              { conditions: conditionsCount, medications: medicationsCount, alerts: alertsCount },
              {
                defaultValue:
                  '{{conditions}} active conditions · {{medications}} medications · {{alerts}} new alerts to review',
              },
            )}
          </p>
        </div>

        {vitals.length > 0 && (
          <div className={cm.sp('mt', 6)}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 60),
                cm.sp('mb', 2),
              )}
            >
              {t(
                'vitalsHeroCard.vitalsLabel',
                { date: recordedLabel },
                { defaultValue: 'Latest vitals · {{date}}' },
              )}
            </p>
            <div className={cm.cn(cm.flex({ gap: 'sm', wrap: 'wrap' }))}>
              {vitals.slice(0, 6).map((v) => (
                <div
                  key={v.label}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.cornerRadius('xl'),
                    cm.backdropBlur('md'),
                    cm.minW({ px: 100 }),
                  )}
                  style={{ backgroundColor: STATE_BG[v.state] }}
                >
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 9 }),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('white', 70),
                    )}
                  >
                    {v.label}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                      cm.fontFamily('mono'),
                      cm.sp('mt', 0.5),
                    )}
                    style={{ color: STATE_TEXT[v.state], fontFamily: 'var(--mol-font-mono)' }}
                  >
                    {v.value}
                    {v.unit && (
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.textColor('white', 60),
                          cm.sp('ml', 1),
                          cm.fontWeight('normal'),
                        )}
                      >
                        {v.unit}
                      </span>
                    )}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

export default VitalsHeroCard
