import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { UserMenu } from './UserMenu.js'

export type TaskFilterBarProps = {
  searchQuery: string
  setSearchQuery: (s: string) => void
  projectId?: string
  filterStatus?: string
  setFilterStatus?: (s: string) => void
  filterPriority?: string
  setFilterPriority?: (s: string) => void
  sortField?: string
  setSortField?: (s: string) => void
  sortOrder?: string
  setSortOrder?: (s: string) => void
}

export default function TaskFilterBar({
  searchQuery,
  setSearchQuery,
  projectId,
}: TaskFilterBarProps) {
  const cm = getClassMap()
  const [openFilter, setOpenFilter] = useState<string | null>(null)
  const filterRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const { t } = useTranslation()

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setOpenFilter(null)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])
  return (
    <header
      className={cm.cn(
        cm.sp('py', 6),
        cm.sp('px', 5),
        cm.when({ from: 'md' }).sp('px', 8),
        cm.flex({ justify: 'between', gap: 'lg' }),
        // Row from md up, but allow wrapping so the search + filter cluster
        // never forces a horizontal overflow inside the shell content area.
        // Sticks BELOW the shell's mobile top bar (h-14); top-0 from md up,
        // where the mobileOnly top bar does not render.
        cm.position('sticky'),
        cm.offset('top', 14),
        cm.when({ from: 'md' }).offset('top', 0),
        cm.zIndex(30),
        cm.bgColor('surface', 80),
        cm.backdropBlur('xl'),
        cm.flexDirection('col'),
        cm.when({ from: 'md' }).flexDirection('row'),
        cm.when({ from: 'md' }).alignItems('center'),
        cm.when({ from: 'md' }).flexWrap('wrap'),
        cm.rowGap(3),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('transparent'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'lg' }),
          cm.flex1,
          cm.minW(0),
          cm.maxW('4xl'),
        )}
      >
        <div className={cm.cn(cm.flex1, cm.position('relative'))}>
          <span
            className={cm.cn(
              cm.textSize('xl'),
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 4),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('on-surface-variant'),
            )}
            data-icon="search"
          >
            search
          </span>
          <input
            className={cm.cn(
              cm.w('full'),
              cm.sp('py', 3),
              cm.sp('pl', 12),
              cm.sp('pr', 4),
              cm.bgColor('surface-container-low'),
              cm.borderStyle('none'),
              cm.cornerRadius('xl'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
              cm.transition('all'),
              cm.textColor('on-surface'),
            )}
            placeholder={t(
              'taskFilterBar.searchPlaceholder',
              {},
              { defaultValue: 'Search tasks...' },
            )}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
          )}
          ref={filterRef}
        >
          <button
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 4),
              cm.sp('py', 2.5),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('xl'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('all'),
            )}
            data-mol-id="filter-priority"
            onClick={() => setOpenFilter(openFilter === 'priority' ? null : 'priority')}
            aria-expanded={openFilter === 'priority'}
          >
            <span
              className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}
              data-icon="low_priority"
            >
              low_priority
            </span>
            <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
              {t('form.priority', {}, { defaultValue: 'Priority' })}
            </span>
          </button>
          <button
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 4),
              cm.sp('py', 2.5),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('xl'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('all'),
            )}
            data-mol-id="filter-project"
            onClick={() => setOpenFilter(openFilter === 'project' ? null : 'project')}
            aria-expanded={openFilter === 'project'}
          >
            <span
              className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}
              data-icon="grid_view"
            >
              grid_view
            </span>
            <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
              {t('taskFilterBar.project', {}, { defaultValue: 'Project' })}
            </span>
          </button>
          <button
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 4),
              cm.sp('py', 2.5),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('xl'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('all'),
            )}
            data-mol-id="filter-date"
            onClick={() => setOpenFilter(openFilter === 'date' ? null : 'date')}
            aria-expanded={openFilter === 'date'}
          >
            <span
              className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}
              data-icon="calendar_today"
            >
              calendar_today
            </span>
            <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
              {t('taskFilterBar.dateRange', {}, { defaultValue: 'Date Range' })}
            </span>
          </button>
        </div>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
        <button
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.roundedFull,
            cm.fontWeight('bold'),
            cm.bgColor('primary'),
            cm.when({ on: 'hover' }).bgColor('primary-container'),
            cm.textColor('on-primary'),
            cm.transition('all'),
            cm.when({ on: 'active' }).scale(95),
            cm.shadow('md'),
            cm.shadowColor('primary', 20),
          )}
          data-mol-id="add-task-btn"
          onClick={() => navigate(projectId ? `/projects/${projectId}/board` : '/')}
        >
          <span className={cm.cn('material-symbols-outlined')} data-icon="add_task">
            add_task
          </span>

          {t('taskFilterBar.addTask', {}, { defaultValue: 'Add Task' })}
        </button>
        <UserMenu />
      </div>
    </header>
  )
}
export { TaskFilterBar }
