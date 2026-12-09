import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'

interface Endpoint {
  id: string
  method: Method
  path: string
  summary: string
  resource: string
  deprecated?: boolean
}

interface EndpointsListProps {
  endpoints: Endpoint[]
  /** Limit rows; default unlimited. */
  limit?: number
}

const METHOD_TINT: Record<Method, { bg: string; text: string }> = {
  GET: {
    get bg() {
      return getClassMap().bgColor('emerald-500', 15)
    },
    get text() {
      return getClassMap().textColor('success')
    },
  },
  POST: {
    get bg() {
      return getClassMap().bgColor('blue-500', 15)
    },
    get text() {
      return getClassMap().textColor('blue-500')
    },
  },
  PUT: {
    get bg() {
      return getClassMap().bgColor('amber-500', 15)
    },
    get text() {
      return getClassMap().textColor('warning')
    },
  },
  DELETE: {
    get bg() {
      return getClassMap().bgColor('red-500', 15)
    },
    get text() {
      return getClassMap().textColor('error')
    },
  },
  PATCH: {
    get bg() {
      return getClassMap().bgColor('violet-500', 15)
    },
    get text() {
      return getClassMap().textColor('violet-500')
    },
  },
}

/**
 * Editorial endpoint list — bold method badge + monospace path + summary
 * + resource group meta + deprecated tag. Translated from CRM's
 * RecentActivities pattern, recoloured to method-tint logic.
 */
export function EndpointsList({ endpoints, limit }: EndpointsListProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const visible = typeof limit === 'number' ? endpoints.slice(0, limit) : endpoints

  if (visible.length === 0) {
    return (
      <p
        className={cm.cn(
          cm.sp('py', 8),
          cm.textCenter,
          cm.textColor('on-surface-variant'),
          cm.textSize('sm'),
        )}
      >
        {t('endpointsList.empty', {}, { defaultValue: 'No endpoints in this group yet.' })}
      </p>
    )
  }

  return (
    <ul
      className={cm.cn(
        cm.divider('y'),
        cm.dividerColor('outline-variant', 40),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.overflow('hidden'),
        cm.shadow('sm'),
      )}
    >
      {visible.map((e) => {
        const tint = METHOD_TINT[e.method]
        return (
          <li
            key={e.id}
            className={cm.cn(
              'group',
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
            )}
          >
            <Link
              to={`/docs/endpoints/${e.id}`}
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(4),
                cm.sp('px', 5),
                cm.sp('py', 3.5),
              )}
            >
              <span
                className={cm.cn(
                  cm.sp('px', 2.5),
                  cm.sp('py', 1),
                  cm.cornerRadius('md'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('widest'),
                  cm.fontFamily('mono'),
                  cm.flexShrink(0),
                  cm.w({ px: 64 }),
                  cm.textAlign('center'),
                  tint.bg,
                  tint.text,
                )}
              >
                {e.method}
              </span>
              <span
                className={cm.cn(
                  cm.flexFactor(1),
                  cm.minW(0),
                  cm.display('flex'),
                  cm.alignItems('baseline'),
                  cm.gap(3),
                  cm.flexWrap('wrap'),
                )}
              >
                <code
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize('sm'),
                    cm.textColor('on-surface'),
                    cm.fontWeight('bold'),
                    cm.textTruncate,
                  )}
                >
                  {e.path}
                </code>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.textTruncate,
                  )}
                >
                  {e.summary}
                </span>
              </span>
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.flexShrink(0),
                )}
              >
                {e.resource}
              </span>
              {e.deprecated && (
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 9 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.bgColor('warning', 10),
                    cm.textColor('warning'),
                    cm.flexShrink(0),
                  )}
                >
                  {t('endpointsList.deprecated', {}, { defaultValue: 'Deprecated' })}
                </span>
              )}
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textColor('on-surface-variant'),
                  cm.when({ group: 'hover' }).textColor('primary'),
                  cm.when({ group: 'hover' }).translateX(0.5),
                  cm.transition('all'),
                  cm.textSize('base'),
                  cm.flexShrink(0),
                )}
                aria-hidden="true"
              >
                arrow_forward
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
