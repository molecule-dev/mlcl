import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
interface PostListPaginationProps {
  total?: number
  page?: number
  pageSize?: number
  onPageChange?: (p: number) => void
}
function PostListPagination({
  total = 0,
  page = 1,
  pageSize = 20,
  onPageChange,
}: PostListPaginationProps) {
  const { t } = useTranslation()
  const cm = getClassMap()
  const limit = pageSize
  const pageCount = Math.max(1, Math.ceil(total / limit))
  const start = total === 0 ? 0 : (page - 1) * limit + 1
  const end = Math.min(page * limit, total)
  return (
    <footer
      className={cm.cn(
        cm.sp('pt', 8),
        cm.flex({ align: 'center', justify: 'between' }),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('surface-container'),
      )}
    >
      <span
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t(
          'postListPagination.showing',
          { start, end, count: total },
          { defaultValue: 'Showing {{start}}-{{end}} of {{count}} stories' },
        )}
      </span>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
        <button
          aria-label={t('common.previousPage', {}, { defaultValue: 'Previous page' })}
          className={cm.cn(
            cm.w(10),
            cm.h(10),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.cornerRadius('lg'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.when({ on: 'disabled' }).opacity(30),
            cm.when({ on: 'disabled' }).cursor('not-allowed'),
            cm.when({ on: ['disabled', 'hover'] }).bgColor('transparent'),
          )}
          disabled={page <= 1}
          onClick={() => onPageChange?.(page - 1)}
        >
          <span className={cm.fv5b245ffa}>chevron_left</span>
        </button>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
          {Array.from(
            { length: Math.min(3, pageCount) },
            (_, i) => Math.max(1, Math.min(page - 1, pageCount - 2)) + i,
          ).map((p) => (
            <button
              key={p}
              onClick={() => onPageChange?.(p)}
              className={
                p === page
                  ? cm.cn(
                      cm.w(10),
                      cm.h(10),
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.cornerRadius('lg'),
                      cm.fontWeight('bold'),
                      cm.textSize('xs'),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                    )
                  : cm.cn(
                      cm.w(10),
                      cm.h(10),
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.cornerRadius('lg'),
                      cm.fontWeight('bold'),
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    )
              }
            >
              {p}
            </button>
          ))}
        </div>
        <button
          aria-label={t('common.nextPage', {}, { defaultValue: 'Next page' })}
          onClick={() => onPageChange?.(page + 1)}
          disabled={page >= pageCount}
          className={cm.cn(
            cm.w(10),
            cm.h(10),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.cornerRadius('lg'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.when({ on: 'disabled' }).opacity(30),
            cm.when({ on: 'disabled' }).cursor('not-allowed'),
            cm.when({ on: ['disabled', 'hover'] }).bgColor('transparent'),
          )}
        >
          <span className={cm.fv5b245ffa}>chevron_right</span>
        </button>
      </div>
    </footer>
  )
}

export default PostListPagination
export { PostListPagination }
