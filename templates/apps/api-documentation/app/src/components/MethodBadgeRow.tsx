import { getClassMap } from '@molecule/app-ui'

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'

interface MethodCount {
  method: Method
  count: number
}

interface MethodBadgeRowProps {
  counts: ReadonlyArray<MethodCount>
}

const METHOD_TINT: Record<Method, { bg: string; text: string }> = {
  GET: {
    get bg() {
      return getClassMap().bgColor('emerald-500', 15)
    },
    get text() {
      return getClassMap().textColor('emerald-400')
    },
  },
  POST: {
    get bg() {
      return getClassMap().bgColor('blue-500', 15)
    },
    get text() {
      return getClassMap().textColor('blue-400')
    },
  },
  PUT: {
    get bg() {
      return getClassMap().bgColor('amber-500', 15)
    },
    get text() {
      return getClassMap().textColor('amber-400')
    },
  },
  DELETE: {
    get bg() {
      return getClassMap().bgColor('red-500', 15)
    },
    get text() {
      return getClassMap().textColor('red-400')
    },
  },
  PATCH: {
    get bg() {
      return getClassMap().bgColor('violet-500', 15)
    },
    get text() {
      return getClassMap().textColor('violet-400')
    },
  },
}

/**
 * Strip of method-count pills — one per HTTP method, count rendered in
 * tabular-nums. Used at the top of the endpoint browse page to show
 * coverage at a glance. Translated from blog's KpiCardsSection /
 * online-store's AdminOrdersStatsGrid pattern.
 */
export function MethodBadgeRow({ counts }: MethodBadgeRowProps) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.flex({ gap: 'sm', wrap: 'wrap' }),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.sp('p', 4),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
      )}
    >
      {counts.map(({ method, count }) => {
        const tint = METHOD_TINT[method]
        return (
          <div
            key={method}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('xl'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(3),
              cm.flexFactor(1),
              cm.minW({ px: 120 }),
              tint.bg,
            )}
          >
            <span
              className={cm.cn(
                cm.sp('px', 2),
                cm.sp('py', 0.5),
                cm.cornerRadius('default'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('widest'),
                cm.fontFamily('mono'),
                cm.flexShrink(0),
                tint.text,
              )}
            >
              {method}
            </span>
            <span
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                cm.fontFamily('mono'),
                tint.text,
              )}
            >
              {count}
            </span>
          </div>
        )
      })}
    </div>
  )
}
