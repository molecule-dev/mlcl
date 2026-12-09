import { getClassMap } from '@molecule/app-ui'

/**
 * Loading placeholder shown while a page's first data fetch is in flight.
 *
 * Data pages previously rendered their curated FALLBACK rows immediately
 * and swapped in the live data a moment later. That swap re-created every
 * row's DOM mid-interaction: a click dispatched at the fallback button
 * landed on a node the re-render had already replaced (focus stuck on a
 * detached element, the row's onClick never fired). Rendering a skeleton
 * until the first fetch settles removes the phantom-DOM window entirely
 * and gives the page a proper loading state.
 */
export function ListSkeleton({ rows = 4, avatar = true }: { rows?: number; avatar?: boolean }) {
  const cm = getClassMap()
  return (
    <div
      data-mol-id="list-skeleton"
      role="status"
      aria-label="Loading"
      className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}
    >
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('px', 5), cm.sp('py', 4))}
        >
          {avatar ? (
            <div
              className={cm.cn(
                cm.h(10),
                cm.w(10),
                cm.flexShrink(0),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-high'),
              )}
            />
          ) : null}
          <div className={cm.cn(cm.flex1, cm.spaceBetween(2, 'vertical'))}>
            <div
              className={cm.cn(
                cm.h(3.5),
                cm.w('1/3'),
                cm.animation('pulse'),
                cm.cornerRadius('default'),
                cm.bgColor('surface-container-high'),
              )}
            />
            <div
              className={cm.cn(
                cm.h(3),
                cm.w('1/2'),
                cm.animation('pulse'),
                cm.cornerRadius('default'),
                cm.bgColor('surface-container-high'),
              )}
            />
          </div>
          <div
            className={cm.cn(
              cm.h(3.5),
              cm.w(16),
              cm.flexShrink(0),
              cm.animation('pulse'),
              cm.cornerRadius('default'),
              cm.bgColor('surface-container-high'),
            )}
          />
        </div>
      ))}
    </div>
  )
}

export default ListSkeleton
