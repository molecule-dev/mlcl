import {
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useReducer,
  useRef,
  useState,
} from 'react'

import {
  createVirtualizer,
  type ScrollToOptions,
  type VirtualScrollInstance,
} from '@molecule/app-virtual-scroll'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

/** Imperative controls, reached through `ref`. */
export interface VirtualListHandle {
  /** Scrolls row `index` into view (e.g. "Jump to oldest"). */
  scrollToIndex(index: number, options?: ScrollToOptions): void
}

export interface VirtualListProps {
  /** Total rows. Pass the FULL total (not the loaded count) so the scrollbar is right. */
  count: number
  /** Estimated row height in px. Rows are measured once rendered, so close is enough. */
  estimateSize: number
  /** Viewport height in px. A virtual list needs a bounded height to scroll inside. */
  height: number
  /** Renders row `index`. Called ONLY for the rows in (or near) the viewport. */
  renderRow: (index: number) => ReactNode
  /** Rows rendered beyond each edge of the viewport. More = less blank flicker, more DOM. */
  overscan?: number
  /** Called with the first and last rendered row index whenever the window moves. */
  onRangeChange?: (first: number, last: number) => void
  /** Accessible name for the list. */
  'aria-label'?: string
  /** Extra classes for the scroll container. */
  className?: string
  /** Imperative handle (React 19 passes `ref` as a prop). */
  ref?: Ref<VirtualListHandle>
}

/**
 * A virtualized vertical list on `@molecule/app-virtual-scroll`: 10,000+ rows
 * scroll smoothly because only the ~20 rows in view (plus `overscan`) exist in
 * the DOM.
 *
 * The bonded provider (`@molecule/app-virtual-scroll-tanstack`) is HEADLESS —
 * it returns geometry only. This component renders the three parts every
 * virtual list needs:
 *
 * 1. a scroll container with a bounded `height` and `overflow: auto`;
 * 2. an inner spacer sized to `getTotalSize()` (this is what makes the
 *    scrollbar represent ALL rows);
 * 3. only `getVirtualItems()`, each absolutely positioned at `item.start`.
 *    That pixel offset and the two heights are the only inline styles — they
 *    are per-render numbers no class can express.
 *
 * Rows are measured with `measureElement` (keyed by `data-index`), so
 * variable-height rows settle without overlap. The instance mutates as the
 * user scrolls; `onChange: rerender` is what repaints the window.
 */
export function VirtualList({
  count,
  estimateSize,
  height,
  renderRow,
  overscan = 8,
  onRangeChange,
  'aria-label': ariaLabel,
  className,
  ref,
}: VirtualListProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [virtualizer, setVirtualizer] = useState<VirtualScrollInstance | null>(null)
  const [, rerender] = useReducer((n: number) => n + 1, 0)
  // Mount-time options, read inside the effect; later changes go through
  // setCount()/setOptions() below. Recreating the instance would reset scroll.
  const initial = useRef({ count, estimateSize, height, overscan })

  useEffect(() => {
    const element = scrollRef.current
    if (!element) return
    const options = initial.current
    const instance = createVirtualizer(element, {
      count: options.count,
      estimateSize: () => options.estimateSize,
      overscan: options.overscan,
      // Rows render before the first layout measurement (and in jsdom tests,
      // where every element is 0x0). A real measurement replaces it.
      initialRect: { width: 0, height: options.height },
      onChange: () => rerender(),
    })
    setVirtualizer(instance)
    return () => instance.destroy()
  }, [])

  // Infinite/paged data: update the count in place — never recreate.
  useEffect(() => {
    if (!virtualizer) return
    virtualizer.setCount(count)
    rerender()
  }, [virtualizer, count])

  useEffect(() => {
    if (!virtualizer) return
    virtualizer.setOptions({ estimateSize: () => estimateSize, overscan })
    rerender()
  }, [virtualizer, estimateSize, overscan])

  useImperativeHandle(
    ref,
    () => ({
      scrollToIndex: (index: number, options?: ScrollToOptions) =>
        virtualizer?.scrollToIndex(index, options),
    }),
    [virtualizer],
  )

  // Stable, so React does not detach + re-measure every row on every render.
  // `null` (a row unmounting) lets the provider drop disconnected elements.
  const measure = useCallback(
    (element: HTMLDivElement | null) => virtualizer?.measureElement(element),
    [virtualizer],
  )

  const items = virtualizer?.getVirtualItems() ?? []
  const totalSize = virtualizer?.getTotalSize() ?? 0
  const first = items.length > 0 ? items[0].index : -1
  const last = items.length > 0 ? items[items.length - 1].index : -1

  const onRangeChangeRef = useRef(onRangeChange)
  useEffect(() => {
    onRangeChangeRef.current = onRangeChange
  })
  useEffect(() => {
    if (first >= 0) onRangeChangeRef.current?.(first, last)
  }, [first, last])

  return (
    <div
      ref={scrollRef}
      role="list"
      aria-label={ariaLabel}
      tabIndex={0}
      className={cm.cn(cm.position('relative'), cm.overflow('auto', 'y'), className)}
      style={{ height }}
      data-mol-id="virtual-list"
    >
      <div className={cm.cn(cm.position('relative'), cm.w('full'))} style={{ height: totalSize }}>
        {items.map((item) => (
          <div
            key={item.key}
            ref={measure}
            data-index={item.index}
            role="listitem"
            aria-setsize={count}
            aria-posinset={item.index + 1}
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 0),
              cm.offset('left', 0),
              cm.w('full'),
            )}
            style={{ transform: `translateY(${item.start}px)` }}
          >
            {renderRow(item.index)}
          </div>
        ))}
      </div>
    </div>
  )
}

export default VirtualList
