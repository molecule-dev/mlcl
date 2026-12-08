import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BookCover } from './BookCover.js'

/**
 * Currently-reading row — cover, title + author, a progress bar with
 * page counts, and an inline "log progress" quick action. Hover lift.
 *
 * Adapted from habit-tracker/HabitChecklistRow.tsx (left-icon + title +
 * meta + right-metric layout); the toggle becomes a progress input.
 */

interface ReadingProgressRowProps {
  id: string
  title: string
  author: string
  coverStyle: string | null
  pageCount: number
  currentPage: number
  percent: number
  onLog: (page: number) => void
  busy?: boolean
}

export function ReadingProgressRow({
  id,
  title,
  author,
  coverStyle,
  pageCount,
  currentPage,
  percent,
  onLog,
  busy = false,
}: ReadingProgressRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'md' }),
        cm.sp('p', 4),
        cm.bgColor('surface-container-lowest'),
        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
        cm.cornerRadius('2xl'),
        cm.transition('all'),
        cm.shadow('sm'),
      )}
    >
      <Link to={`/books/${id}`} className={cm.cn(cm.shrink0)} aria-label={title}>
        <BookCover title={title} author={author} coverStyle={coverStyle} size="sm" />
      </Link>

      <Link to={`/books/${id}`} className={cm.cn(cm.flex1, cm.minW(0))}>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <span
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('bold'),
              cm.textTruncate,
              cm.textColor('on-surface'),
            )}
          >
            {title}
          </span>
        </div>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.sp('mt', 1),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
            cm.textTruncate,
          )}
        >
          {author}
        </p>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mt', 2))}>
          <div
            className={cm.cn(
              cm.h(2),
              cm.flexFactor(1),
              cm.cornerRadius('full'),
              cm.bgColor('surface-container'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(cm.h('full'), cm.cornerRadius('full'))}
              style={{
                width: `${Math.min(100, percent)}%`,
                background:
                  'linear-gradient(90deg, var(--color-gradient-hero-start), var(--color-gradient-hero-end))',
              }}
            />
          </div>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'readingProgressRow.pages',
              { current: currentPage, total: pageCount },
              { defaultValue: '{{current}}/{{total}} pp' },
            )}
          </span>
        </div>
      </Link>

      <form
        className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.shrink0)}
        onSubmit={(e) => {
          e.preventDefault()
          const form = e.currentTarget
          const input = form.elements.namedItem('page') as HTMLInputElement | null
          if (input) {
            onLog(Number(input.value))
            input.value = ''
          }
        }}
      >
        <input
          type="number"
          name="page"
          min={currentPage}
          max={pageCount}
          defaultValue={currentPage || ''}
          disabled={busy}
          data-mol-id={`progress-input-${id}`}
          aria-label={t(
            'readingProgressRow.logAria',
            { title },
            { defaultValue: 'Current page in {{title}}' },
          )}
          className={cm.cn(
            cm.w(16),
            cm.sp('px', 2),
            cm.sp('py', 1),
            cm.textSize('sm'),
            cm.textAlign('center'),
            cm.borderWidth(2),
            cm.borderColor('outline-variant'),
            cm.cornerRadius('lg'),
            cm.bgColor('surface'),
            cm.textColor('on-surface'),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.when({ on: 'focus' }).outline('none'),
            cm.transition('colors'),
          )}
        />
        <button
          type="submit"
          disabled={busy}
          data-mol-id={`progress-log-${id}`}
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
        >
          {t('readingProgressRow.log', {}, { defaultValue: 'Log' })}
        </button>
      </form>
    </div>
  )
}
