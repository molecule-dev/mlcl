import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Three summary cards — this year's finishes, pages read, average rating.
 * Each card has a colored icon chip, uppercase 10px label, and font-extrabold
 * value with hover-lift transition.
 *
 * Adapted from habit-tracker/HabitStatsTriad.tsx.
 */

interface ReadingStatsTriadProps {
  finishedThisYear: number
  pagesRead: number
  avgRating: number
  currentlyReading: number
}

interface StatProps {
  icon: string
  label: string
  value: string
  caption: string
  accentVar: string
  iconColor: string
}

function StatCard({ icon, label, value, caption, accentVar, iconColor }: StatProps) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.accentCard({ tone: 'custom' }),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
        'group',
      )}
      style={{ ['--mol-accent' as string]: `var(${accentVar})` }}
    >
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 4))}>
        <div
          className={cm.cn(
            cm.sp('p', 3),
            cm.bgColor('surface'),
            cm.cornerRadius('xl'),
            cm.shadow('sm'),
            cm.when({ group: 'hover' }).scale(110),
            cm.transition('transform'),
          )}
          style={{ color: `var(${iconColor})` }}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            {icon}
          </span>
        </div>
        <span className={cm.accentCardLabel({ tone: 'custom' })}>{label}</span>
      </div>
      <p
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.sp('mb', 1),
          cm.textColor('on-surface-variant'),
        )}
      >
        {caption}
      </p>
      <p
        className={cm.cn(
          cm.textSize('4xl'),
          cm.fontWeight('extrabold'),
          cm.letterSpacing('tight'),
          cm.textColor('on-surface'),
        )}
      >
        {value}
      </p>
    </div>
  )
}

export function ReadingStatsTriad({
  finishedThisYear,
  pagesRead,
  avgRating,
  currentlyReading,
}: ReadingStatsTriadProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section
      className={cm.cn(
        cm.grid({ gap: 'lg' }),
        cm.gridColumns(1),
        cm.when({ from: 'md' }).gridColumns(3),
      )}
    >
      <StatCard
        icon="auto_stories"
        accentVar="--mol-color-primary"
        iconColor="--mol-color-primary"
        label={t('readingStatsTriad.finishedLabel', {}, { defaultValue: 'This year' })}
        caption={t(
          'readingStatsTriad.finishedCaption',
          { count: currentlyReading },
          { defaultValue: '{{count}} currently on the nightstand' },
        )}
        value={t(
          'readingStatsTriad.finishedValue',
          { count: finishedThisYear },
          { defaultValue: '{{count}} books' },
        )}
      />
      <StatCard
        icon="menu_book"
        accentVar="--mol-color-secondary"
        iconColor="--mol-color-secondary"
        label={t('readingStatsTriad.pagesLabel', {}, { defaultValue: 'Pages read' })}
        caption={t('readingStatsTriad.pagesCaption', {}, { defaultValue: 'Across finished books' })}
        value={String(pagesRead)}
      />
      <StatCard
        icon="star"
        accentVar="--color-achievement"
        iconColor="--color-achievement"
        label={t('readingStatsTriad.ratingLabel', {}, { defaultValue: 'Avg rating' })}
        caption={t(
          'readingStatsTriad.ratingCaption',
          {},
          { defaultValue: 'Out of 5, rated books only' },
        )}
        value={avgRating > 0 ? avgRating.toFixed(1) : '—'}
      />
    </section>
  )
}
