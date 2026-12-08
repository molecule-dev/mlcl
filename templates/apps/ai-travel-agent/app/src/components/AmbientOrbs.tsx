import { getClassMap } from '@molecule/app-ui'

/**
 * AmbientOrbs — Wayfarer signature backdrop.
 *
 * Two large blurred radial blobs (violet primary + cyan accent) that sit
 * behind page content to give the dark UI its characteristic depth.
 * Pointer-events-none so they never intercept clicks. Position the parent
 * `relative overflow-hidden` to clip them.
 */
export function AmbientOrbs() {
  const cm = getClassMap()
  return (
    <div
      aria-hidden="true"
      className={cm.cn(
        cm.position('absolute'),
        cm.inset0,
        cm.pointerEvents('none'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.roundedFull,
          cm.offset('top', { percent: -15 }),
          cm.offset('left', { percent: -10 }),
          cm.w({ rem: 36 }),
          cm.h({ rem: 36 }),
          cm.bgColor('primary', 25),
          cm.blur({ px: 120 }),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.roundedFull,
          cm.offset('bottom', { percent: -15 }),
          cm.offset('right', { percent: -10 }),
          cm.w({ rem: 32 }),
          cm.h({ rem: 32 }),
          cm.bgColor('secondary', 15),
          cm.blur({ px: 110 }),
        )}
      />
    </div>
  )
}
