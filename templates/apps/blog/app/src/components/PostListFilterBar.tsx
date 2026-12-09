import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
interface PostListFilterBarProps {
  activeFilter: string
  onFilterChange: (f: string) => void
  searchQuery: string
  onSearchChange: (q: string) => void
  totalCount?: number
}
function PostListFilterBar({
  activeFilter,
  onFilterChange,
  searchQuery,
  onSearchChange,
  totalCount = 0,
}: PostListFilterBarProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between', wrap: 'wrap' }),
        cm.rowGap(2),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 10),
        cm.sp('pb', 0.5),
      )}
    >
      <div
        role="tablist"
        className={cm.cn(
          cm.flex({ wrap: 'wrap' }),
          cm.columnGap(4),
          cm.when({ from: 'md' }).columnGap(8),
          cm.rowGap(1),
        )}
      >
        <button
          role="tab"
          aria-selected={activeFilter === 'all'}
          onClick={() => onFilterChange('all')}
          className={
            activeFilter === 'all'
              ? cm.cn(
                  cm.sp('pb', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.position('relative'),
                  cm.textColor('primary-container'),
                )
              : cm.cn(
                  cm.sp('pb', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.transition('colors'),
                )
          }
        >
          {totalCount > 0
            ? t('status.all', { count: totalCount }, { defaultValue: 'All' })
            : t('postListFilterBar.tabAll', {}, { defaultValue: 'All' })}
          {activeFilter === 'all' && (
            <div
              className={cm.cn(
                cm.w('full'),
                cm.h(0.5),
                cm.position('absolute'),
                cm.offset('bottom', 0),
                cm.offset('left', 0),
                cm.bgColor('primary-container'),
              )}
            />
          )}
        </button>
        <button
          role="tab"
          aria-selected={activeFilter === 'published'}
          onClick={() => onFilterChange('published')}
          className={
            activeFilter === 'published'
              ? cm.cn(
                  cm.sp('pb', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.position('relative'),
                  cm.textColor('primary-container'),
                )
              : cm.cn(
                  cm.sp('pb', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.transition('colors'),
                )
          }
        >
          {t('status.published', {}, { defaultValue: 'Published' })}
          {activeFilter === 'published' && (
            <div
              className={cm.cn(
                cm.w('full'),
                cm.h(0.5),
                cm.position('absolute'),
                cm.offset('bottom', 0),
                cm.offset('left', 0),
                cm.bgColor('primary-container'),
              )}
            />
          )}
        </button>
        <button
          role="tab"
          aria-selected={activeFilter === 'draft'}
          onClick={() => onFilterChange('draft')}
          className={
            activeFilter === 'draft'
              ? cm.cn(
                  cm.sp('pb', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.position('relative'),
                  cm.textColor('primary-container'),
                )
              : cm.cn(
                  cm.sp('pb', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.transition('colors'),
                )
          }
        >
          {t('postListFilterBar.tabDrafts', {}, { defaultValue: 'Drafts' })}
          {activeFilter === 'draft' && (
            <div
              className={cm.cn(
                cm.w('full'),
                cm.h(0.5),
                cm.position('absolute'),
                cm.offset('bottom', 0),
                cm.offset('left', 0),
                cm.bgColor('primary-container'),
              )}
            />
          )}
        </button>
        <button
          role="tab"
          aria-selected={activeFilter === 'scheduled'}
          onClick={() => onFilterChange('scheduled')}
          className={
            activeFilter === 'scheduled'
              ? cm.cn(
                  cm.sp('pb', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.position('relative'),
                  cm.textColor('primary-container'),
                )
              : cm.cn(
                  cm.sp('pb', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.transition('colors'),
                )
          }
        >
          {t('postListFilterBar.tabScheduled', {}, { defaultValue: 'Scheduled' })}
          {activeFilter === 'scheduled' && (
            <div
              className={cm.cn(
                cm.w('full'),
                cm.h(0.5),
                cm.position('absolute'),
                cm.offset('bottom', 0),
                cm.offset('left', 0),
                cm.bgColor('primary-container'),
              )}
            />
          )}
        </button>
      </div>
      <div className={cm.cn(cm.fvd683bc2b, cm.w('full'), cm.when({ from: 'sm' }).w('auto'))}>
        <span className={cm.fv634ea742}>search</span>
        <input
          className={cm.cn(
            cm.sp('pl', 10),
            cm.sp('pr', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.w('full'),
            cm.when({ from: 'sm' }).w(64),
            cm.bgColor('surface-container-low'),
            cm.borderStyle('none'),
            cm.cornerRadius('xl'),
            cm.when({ on: 'focus' }).ring(1),
            cm.when({ on: 'focus' }).ringColor('primary', 20),
            cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 40),
          )}
          aria-label={t('postListFilterBar.searchLabel', {}, { defaultValue: 'Search posts' })}
          placeholder={t(
            'postListFilterBar.searchPlaceholderStories',
            {},
            { defaultValue: 'Search stories...' },
          )}
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>
    </div>
  )
}

export default PostListFilterBar
export { PostListFilterBar }
