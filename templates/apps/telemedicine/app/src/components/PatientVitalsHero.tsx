import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Vital {
  label: string
  value: string
  unit: string
  state: 'good' | 'warn' | 'urgent'
}

interface PatientVitalsHeroProps {
  patientCount: number
  visitsToday: number
  pendingMessages: number
  openPrescriptions: number
  /** Optional patient-snapshot vitals to feature in the hero (BP, HR, SpO2, etc). */
  vitals?: ReadonlyArray<Vital>
  /** Doctor's name for the welcome line. */
  providerName?: string
  /** Time-of-day greeting ("Good morning" / afternoon / evening). */
  greeting?: string
  /** Patient label for the vitals strip. Falls back to a generic label when undefined. */
  vitalsPatientLabel?: string
}

const STATE_COLOR: Record<Vital['state'], { bg: string; text: string }> = {
  good: {
    bg: 'color-mix(in srgb, var(--color-success, #10b981) 15%, transparent)',
    text: 'var(--color-success, #10b981)',
  },
  warn: {
    bg: 'color-mix(in srgb, var(--color-warning, #f59e0b) 18%, transparent)',
    text: 'var(--color-warning, #f59e0b)',
  },
  urgent: {
    bg: 'color-mix(in srgb, var(--color-error, #ef4444) 18%, transparent)',
    text: 'var(--color-error, #ef4444)',
  },
}

/**
 * Calm clinical hero for Solace — teal-on-deep-slate panel with a vitals
 * chip strip, a soft animated heartbeat curve in the background, and
 * editorial caregiver greeting. Translated from CRM's RevenueOverviewCard
 * gradient + DashboardWelcomeHeader, recoloured to Solace's teal palette.
 */
export function PatientVitalsHero({
  patientCount,
  visitsToday,
  pendingMessages,
  openPrescriptions,
  vitals = [],
  providerName,
  greeting,
  vitalsPatientLabel,
}: PatientVitalsHeroProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <section
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.shadow('2xl'),
        cm.shadowColor('on-surface', 10),
      )}
      style={{ backgroundColor: 'var(--color-hero-surface, #0f2937)', minHeight: '380px' }}
    >
      <div
        className={cm.cn(cm.position('absolute'), cm.inset(0))}
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 35%, color-mix(in srgb, var(--color-primary) 45%, transparent) 0%, transparent 35%),' +
            'radial-gradient(circle at 70% 25%, color-mix(in srgb, var(--color-accent) 30%, transparent) 0%, transparent 30%),' +
            'radial-gradient(circle at 85% 70%, color-mix(in srgb, var(--color-secondary) 30%, transparent) 0%, transparent 32%),' +
            'linear-gradient(135deg, var(--color-hero-surface, #0f2937) 0%, var(--color-hero-surface-end, #134e4a) 100%)',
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
          cm.translateY('-1/2'),
          cm.w('full'),
          cm.opacity(30),
        )}
        style={{ color: 'var(--color-accent)' }}
        height="80"
        viewBox="0 0 800 80"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0,40 L120,40 L140,40 L150,20 L160,60 L170,10 L180,60 L195,40 L320,40 L340,40 L350,20 L360,60 L370,10 L380,60 L395,40 L520,40 L540,40 L550,20 L560,60 L570,10 L580,60 L595,40 L800,40"
          stroke="currentColor"
          strokeWidth="2"
          fill="none"
        />
      </svg>

      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('bottom', -24),
          cm.w(72),
          cm.h(72),
          cm.cornerRadius('full'),
          cm.bgColor('teal-500', 20),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 12),
          cm.offset('top', 12),
          cm.w(20),
          cm.h(20),
          cm.cornerRadius('full'),
          cm.bgColor('emerald-400', 30),
          cm.blur('2xl'),
        )}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.sp('p', 8),
          cm.when({ from: 'lg' }).sp('p', 10),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.justifyContent('between'),
          cm.minH({ px: 380 }),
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
              {t('patientVitalsHero.liveLabel', {}, { defaultValue: 'On call · live' })}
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
            {t('patientVitalsHero.compliance', {}, { defaultValue: 'HIPAA · encrypted' })}
          </span>
        </div>

        <div className={cm.sp('mt', 6)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('teal-300', 80),
              cm.sp('mb', 2),
            )}
          >
            {t('patientVitalsHero.eyebrow', {}, { defaultValue: 'Provider dashboard' })}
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
            {providerName
              ? t(
                  'patientVitalsHero.greetingNamed',
                  { greeting: greeting ?? 'Hello', name: providerName },
                  { defaultValue: '{{greeting}}, {{name}}' },
                )
              : (greeting ?? t('patientVitalsHero.greeting', {}, { defaultValue: 'Hello' }))}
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
              'patientVitalsHero.subline',
              { count: visitsToday },
              { defaultValue: '{{count}} consults on your schedule today' },
            )}
          </p>
        </div>

        {/* Vitals chips strip */}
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
              {vitalsPatientLabel
                ? t(
                    'patientVitalsHero.vitalsLabelFor',
                    { patient: vitalsPatientLabel },
                    { defaultValue: 'Last patient vitals · {{patient}}' },
                  )
                : t('patientVitalsHero.vitalsLabel', {}, { defaultValue: 'Recent patient vitals' })}
            </p>
            <div className={cm.cn(cm.flex({ gap: 'sm', wrap: 'wrap' }))}>
              {vitals.slice(0, 6).map((v) => {
                const c = STATE_COLOR[v.state]
                return (
                  <div
                    key={v.label}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.cornerRadius('xl'),
                      cm.backdropBlur('md'),
                    )}
                    style={{ backgroundColor: c.bg }}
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
                      style={{ color: c.text }}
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
                )
              })}
            </div>
          </div>
        )}

        {/* Stat tiles */}
        <div className={cm.cn(cm.grid({ cols: 4, gap: 'md' }), cm.sp('mt', 6))}>
          {[
            {
              label: t('patientVitalsHero.patients', {}, { defaultValue: 'Patients' }),
              value: patientCount.toLocaleString(),
              tone: cm.textColor('white'),
            },
            {
              label: t('status.today', {}, { defaultValue: 'Today' }),
              value: visitsToday.toString(),
              tone: cm.textColor('teal-300'),
            },
            {
              label: t('nav.messages', {}, { defaultValue: 'Messages' }),
              value: pendingMessages.toString(),
              tone: pendingMessages > 0 ? cm.textColor('amber-300') : cm.textColor('white', 70),
            },
            {
              label: t('patientVitalsHero.scripts', {}, { defaultValue: 'Rx open' }),
              value: openPrescriptions.toString(),
              tone: cm.textColor('emerald-300'),
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className={cm.cn(
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.cornerRadius('xl'),
                cm.sp('p', 3),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 60),
                )}
              >
                {stat.label}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  cm.sp('mt', 1),
                  stat.tone,
                )}
              >
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
