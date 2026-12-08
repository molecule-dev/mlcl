import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Pet profile card — circular avatar with species icon badge bottom-right
 * and a health-status accent bar (the fleet's inset accent-bar treatment), matching DESIGN.md
 * "Pet Profile Card" spec (avatar 80px circle, species badge 24px,
 * health-status pill at bottom).
 *
 * Translated from health-records' MedicationCard.tsx (accent bar +
 * shadow-sm rounded-2xl shell) and personal-finance's account-card pattern,
 * recoloured to Nuzzle's pet semantic palette (healthy / attention /
 * critical / vaccinated).
 */
export type PetSpecies = 'dog' | 'cat' | 'bird' | 'rabbit' | 'fish' | 'other'

export type HealthStatus = 'healthy' | 'attention' | 'critical' | 'vaccinated'

export interface PetProfileCardProps {
  /** Pet id — when present the card links to /pets/:id. */
  id?: string
  name: string
  species: PetSpecies
  breed?: string
  /** Age display, e.g. "5 yrs" or "8 mo". */
  ageLabel?: string
  /** Optional photo URL (squared). */
  photoUrl?: string
  health: HealthStatus
  /** Status copy, e.g. "Vaccinations up to date". */
  statusLabel?: string
}

const SPECIES_ICON: Record<PetSpecies, string> = {
  dog: 'sound_detection_dog_barking',
  cat: 'pets',
  bird: 'flutter',
  rabbit: 'cruelty_free',
  fish: 'water',
  other: 'pets',
}

const SPECIES_LABEL: Record<PetSpecies, string> = {
  dog: 'Dog',
  cat: 'Cat',
  bird: 'Bird',
  rabbit: 'Rabbit',
  fish: 'Fish',
  other: 'Other',
}

const HEALTH_BORDER: Record<HealthStatus, string> = {
  healthy: 'var(--color-pet-healthy)',
  attention: 'var(--color-pet-attention)',
  critical: 'var(--color-pet-critical)',
  vaccinated: 'var(--color-pet-vaccinated)',
}

const HEALTH_PILL: Record<HealthStatus, string> = {
  get healthy() {
    return getClassMap().cn(
      getClassMap().bgColor('success-container'),
      getClassMap().textColor('on-success-container'),
    )
  },
  get attention() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-container'),
      getClassMap().textColor('on-warning-container'),
    )
  },
  get critical() {
    return getClassMap().cn(
      getClassMap().bgColor('error-container'),
      getClassMap().textColor('on-error-container'),
    )
  },
  get vaccinated() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary-container'),
      getClassMap().textColor('on-tertiary-container'),
    )
  },
}

export function PetProfileCard({
  id,
  name,
  species,
  breed,
  ageLabel,
  photoUrl,
  health,
  statusLabel,
}: PetProfileCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const inner = (
    <article
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center' }),
        cm.sp('p', 5),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('all'),
        cm.h('full'),
        cm.accentCard({ tone: 'custom' }),
      )}
      style={{ ['--mol-accent' as string]: HEALTH_BORDER[health] }}
    >
      <div className={cm.cn(cm.position('relative'))}>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.roundedFull,
            cm.overflow('hidden'),
            cm.borderWidth({ px: 3 }),
            cm.borderColor('primary'),
          )}
          style={{ width: '80px', height: '80px', backgroundColor: 'var(--color-pet-booked-bg)' }}
        >
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={name}
              className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
            />
          ) : (
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), cm.textColor('primary'))}
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              {SPECIES_ICON[species]}
            </span>
          )}
        </div>
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', -1),
            cm.offset('right', -1),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.roundedFull,
            cm.bgColor('surface'),
            cm.shadow('md'),
          )}
          style={{ width: '28px', height: '28px' }}
          aria-hidden="true"
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.textColor('primary'))}>
            {SPECIES_ICON[species]}
          </span>
        </span>
      </div>

      <p
        className={cm.cn(
          cm.textSize('xl'),
          cm.fontWeight('bold'),
          cm.sp('mt', 4),
          cm.textTruncate,
          cm.maxW('full'),
        )}
        style={{ fontFamily: "var(--mol-font-display, 'Plus Jakarta Sans', 'Inter', sans-serif)" }}
      >
        {name}
      </p>
      <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
        {breed && ageLabel
          ? t(
              'petProfileCard.breedAndAge',
              { breed, age: ageLabel },
              { defaultValue: '{{breed}} · {{age}}' },
            )
          : breed ||
            ageLabel ||
            t(`petProfileCard.species.${species}`, {}, { defaultValue: SPECIES_LABEL[species] })}
      </p>

      <span
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.sp('mt', 4),
          cm.w('full'),
          cm.textCenter,
          cm.sp('px', 3),
          cm.sp('py', 1.5),
          cm.textSize({ px: 10 }),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.cornerRadius('full'),
          HEALTH_PILL[health],
        )}
      >
        {statusLabel ??
          t(
            `petProfileCard.health.${health}`,
            {},
            {
              defaultValue:
                health === 'healthy'
                  ? 'Healthy'
                  : health === 'attention'
                    ? 'Needs attention'
                    : health === 'critical'
                      ? 'Critical'
                      : 'Up to date',
            },
          )}
      </span>
    </article>
  )

  return id ? (
    <Link to={`/pets/${id}`} className={cm.cn(cm.display('block'), cm.h('full'))}>
      {inner}
    </Link>
  ) : (
    inner
  )
}

export default PetProfileCard
