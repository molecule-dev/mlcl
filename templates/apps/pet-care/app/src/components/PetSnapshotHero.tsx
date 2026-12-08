import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Nuzzle Dashboard hero — teal-to-emerald gradient surface with the pet
 * household headline (greeting), a chip strip of pet avatars (each with
 * a status dot), and a frosted-glass eyebrow announcing the next
 * upcoming appointment.
 *
 * Translated from health-records' VitalsHeroCard.tsx + telemedicine's
 * PatientVitalsHero.tsx — gradient hero shape, decorative orbs, and
 * frosted-glass status pill come from those siblings; the pet avatar
 * chip strip is recoloured to Nuzzle's teal-emerald palette and uses
 * circular avatars per DESIGN.md "Pet profile cards always use
 * circular avatars".
 */
export type PetSpecies = 'dog' | 'cat' | 'bird' | 'rabbit' | 'fish' | 'other'

export type PetHealth = 'healthy' | 'attention' | 'critical'

export interface PetChip {
  id: string
  name: string
  species: PetSpecies
  health: PetHealth
  /** Optional photo URL (squared). Falls back to species icon. */
  photoUrl?: string
}

export interface PetSnapshotHeroProps {
  /** Owner's first name (or display name). */
  ownerName?: string
  /** Pets to feature in the chip strip (max 6 shown). */
  pets: ReadonlyArray<PetChip>
  petsCount: number
  upcomingCount: number
  alertsCount: number
  /** Display label for the next appointment, e.g. "Today, 3:00 PM · Dr. Riley". */
  nextAppointmentLabel?: string
}

const SPECIES_ICON: Record<PetSpecies, string> = {
  dog: 'sound_detection_dog_barking',
  cat: 'pets',
  bird: 'flutter',
  rabbit: 'cruelty_free',
  fish: 'water',
  other: 'pets',
}

const HEALTH_COLOR: Record<PetHealth, string> = {
  healthy: 'var(--color-pet-healthy)',
  attention: 'var(--color-pet-attention)',
  critical: 'var(--color-pet-critical)',
}

export function PetSnapshotHero({
  ownerName,
  pets,
  petsCount,
  upcomingCount,
  alertsCount,
  nextAppointmentLabel,
}: PetSnapshotHeroProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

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
      style={{ backgroundColor: 'var(--color-brand-navy)', minHeight: '380px' }}
    >
      <div
        className={cm.cn(cm.position('absolute'), cm.inset(0))}
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 30%, color-mix(in srgb, var(--mol-color-primary) 55%, transparent) 0%, transparent 35%),' +
            'radial-gradient(circle at 75% 25%, color-mix(in srgb, var(--mol-color-secondary) 30%, transparent) 0%, transparent 32%),' +
            'radial-gradient(circle at 85% 75%, color-mix(in srgb, var(--mol-color-primary-light) 30%, transparent) 0%, transparent 30%),' +
            'linear-gradient(135deg, var(--color-brand-navy) 0%, var(--mol-color-primary-dark) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Decorative orbs */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.cornerRadius('full'),
          cm.bgColor('cyan-500', 20),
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

      {/* Paw-print silhouettes — subtle decorative */}
      <svg
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 8),
          cm.offset('bottom', 12),
          cm.opacity(10),
        )}
        width="160"
        height="120"
        viewBox="0 0 160 120"
        aria-hidden="true"
      >
        <circle cx="40" cy="40" r="14" fill="white" />
        <circle cx="80" cy="22" r="11" fill="white" />
        <circle cx="120" cy="40" r="14" fill="white" />
        <circle cx="56" cy="72" r="11" fill="white" />
        <circle cx="104" cy="72" r="11" fill="white" />
        <ellipse cx="80" cy="92" rx="26" ry="20" fill="white" />
      </svg>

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
              {t('petSnapshotHero.liveLabel', {}, { defaultValue: 'All pets · Live' })}
            </span>
          </div>
          {nextAppointmentLabel && (
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('surface', 15),
                cm.backdropBlur('md'),
                cm.textColor('white', 90),
              )}
            >
              {t(
                'petSnapshotHero.nextAppointment',
                { label: nextAppointmentLabel },
                { defaultValue: 'Next: {{label}}' },
              )}
            </span>
          )}
        </div>

        <div className={cm.sp('mt', 6)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('cyan-300', 90),
              cm.sp('mb', 2),
            )}
          >
            {t('petSnapshotHero.eyebrow', {}, { defaultValue: 'Your pet household' })}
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
            {ownerName
              ? t(
                  'petSnapshotHero.greetingNamed',
                  { name: ownerName },
                  { defaultValue: 'Hi, {{name}}' },
                )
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
              'petSnapshotHero.subline',
              { pets: petsCount, upcoming: upcomingCount, alerts: alertsCount },
              {
                defaultValue:
                  '{{pets}} pets in your care · {{upcoming}} upcoming visits · {{alerts}} health alerts',
              },
            )}
          </p>
        </div>

        {pets.length > 0 && (
          <div className={cm.sp('mt', 6)}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 60),
                cm.sp('mb', 3),
              )}
            >
              {t('petSnapshotHero.petsLabel', {}, { defaultValue: 'Your pets' })}
            </p>
            <div className={cm.cn(cm.flex({ gap: 'md', wrap: 'wrap' }))}>
              {pets.slice(0, 6).map((p) => (
                <div
                  key={p.id}
                  className={cm.cn(cm.flex({ direction: 'col', align: 'center', gap: 'xs' }))}
                >
                  <div className={cm.cn(cm.position('relative'))}>
                    <div
                      className={cm.cn(
                        cm.w(12),
                        cm.h(12),
                        cm.roundedFull,
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.overflow('hidden'),
                        cm.bgColor('surface', 15),
                        cm.backdropBlur('md'),
                        cm.borderWidth(2),
                      )}
                      style={{ borderColor: HEALTH_COLOR[p.health] }}
                    >
                      {p.photoUrl ? (
                        <img
                          src={p.photoUrl}
                          alt={p.name}
                          className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                        />
                      ) : (
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textColor('white'),
                            cm.textSize('xl'),
                          )}
                        >
                          {SPECIES_ICON[p.species]}
                        </span>
                      )}
                    </div>
                    <span
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('bottom', -0.5),
                        cm.offset('right', -0.5),
                        cm.w(4),
                        cm.h(4),
                        cm.cornerRadius('full'),
                        cm.borderWidth(2),
                        cm.borderColor('surface'),
                      )}
                      style={{ backgroundColor: HEALTH_COLOR[p.health] }}
                      role="img"
                      aria-label={p.health}
                    />
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.textColor('white', 90),
                      cm.maxW({ px: 60 }),
                      cm.textTruncate,
                      cm.textAlign('center'),
                    )}
                  >
                    {p.name}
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

export default PetSnapshotHero
