import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { displayName, type Person, yearsLabel } from '../lib/people.js'

export interface PersonCardProps {
  person: Person
  /** Highlight treatment for the tree's root person. */
  isRoot?: boolean
  /** Size variant — `tree` (compact node card) or `list` (directory row). */
  variant?: 'tree' | 'list'
}

function initials(p: Person): string {
  const a = p.first_name?.[0] ?? ''
  const b = p.last_name?.[0] ?? ''
  return (a + b).toUpperCase() || '?'
}

/**
 * Person card — the shared visual unit of the tree view and the people
 * directory. Initials avatar, archival-serif name, birth–death years, and a
 * deceased marker when a death date is recorded.
 */
export function PersonCard({ person, isRoot = false, variant = 'tree' }: PersonCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const years = yearsLabel(person)
  const deceased = Boolean(person.death_date)

  const avatar = (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.roundedFull,
        cm.fontWeight('bold'),
        isRoot ? cm.textColor('white') : cm.textColor('on-primary-container'),
        variant === 'tree'
          ? cm.cn(cm.w(9), cm.h(9), cm.textSize('xs'))
          : cm.cn(cm.w(10), cm.h(10), cm.textSize('sm')),
      )}
      style={{
        backgroundColor: isRoot ? 'var(--color-tree-root)' : 'var(--color-tree-root-bg)',
        fontFamily: 'var(--mol-font-tree)',
      }}
      aria-hidden="true"
    >
      {initials(person)}
    </div>
  )

  const nameLine = (
    <p
      className={cm.cn(
        cm.fontWeight('semibold'),
        cm.lineHeight('tight'),
        deceased && cm.textColor('on-surface-variant'),
      )}
      style={{ fontFamily: 'var(--mol-font-tree)' }}
    >
      {displayName(person)}
      {deceased && (
        <span
          className={cm.cn(cm.sp('ml', 1), cm.textSize('xs'))}
          title={t('personCard.deceased', {}, { defaultValue: 'Deceased' })}
        >
          †
        </span>
      )}
    </p>
  )

  if (variant === 'list') {
    return (
      <Link
        to={`/people/${person.id}`}
        data-mol-id={`person-card-${person.id}`}
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'md' }),
          cm.sp('p', 4),
          cm.w('full'),
          cm.cornerRadius('xl'),
          cm.bgColor('surface-container-lowest'),
          cm.when({ on: 'hover' }).shadow('md'),
          cm.transition('all'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 10),
        )}
      >
        {avatar}
        <div className={cm.cn(cm.flex({ direction: 'col' }))}>
          {nameLine}
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.tabularNumbers,
            )}
          >
            {years || t('personCard.yearsUnknown', {}, { defaultValue: 'Dates unknown' })}
          </p>
        </div>
      </Link>
    )
  }

  return (
    <Link
      to={`/people/${person.id}`}
      data-mol-id={`person-card-${person.id}`}
      aria-label={t(
        'personCard.ariaLabel',
        { name: displayName(person), years },
        { defaultValue: '{{name}}{{years}} — view profile' },
      )}
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', gap: 'xs' }),
        cm.sp('p', 3),
        cm.w(44),
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container-lowest'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('all'),
        cm.borderWidth(),
        isRoot
          ? cm.cn(cm.borderColor('primary'), cm.shadow('md'))
          : cm.borderColor('outline-variant', undefined, 40),
      )}
    >
      {avatar}
      <div className={cm.cn(cm.textCenter)}>
        {nameLine}
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
            cm.tabularNumbers,
          )}
        >
          {years || t('personCard.yearsUnknown', {}, { defaultValue: 'Dates unknown' })}
        </p>
      </div>
    </Link>
  )
}

export default PersonCard
