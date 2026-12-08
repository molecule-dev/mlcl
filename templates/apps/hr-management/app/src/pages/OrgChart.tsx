import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface OrgNode {
  id: string
  name: string
  title: string
  department: string
  initial: string
  children: OrgNode[]
}

export function OrgChart() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [tree, setTree] = useState<OrgNode | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback((): Promise<void> => {
    setLoading(true)
    return http
      .get('/api/org-tree')
      .then((res) => {
        setTree(unwrapSingle<OrgNode>(res))
      })
      .catch(() => {
        setError(t('nav.failedToLoad', {}, { defaultValue: 'Failed to load.' }))
      })
      .finally(() => {
        setLoading(false)
      })
  }, [http, t])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.stack(8))}>
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary-dark'),
          )}
        >
          {t('orgChart.eyebrow', {}, { defaultValue: 'Reporting structure' })}
        </p>
        <h1
          className={cm.cn(
            cm.sp('mt', 2),
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('orgChart.heading', {}, { defaultValue: 'Org chart' })}
        </h1>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'orgChart.subheading',
            { appName: APP_NAME },
            {
              defaultValue:
                'A living view of how {{appName}} reports up. Click any node to open the profile.',
            },
          )}
        </p>
      </header>

      <section
        className={cm.cn(
          cm.sp('p', 8),
          cm.cornerRadius({ rem: 2 }),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
          cm.overflow('auto', 'x'),
        )}
      >
        {loading ? (
          <p className={cm.cn(cm.textColor('on-surface-variant'))}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : error ? (
          <LoadErrorBanner message={error} onRetry={load} />
        ) : !tree ? (
          <p className={cm.cn(cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('orgChart.empty', {}, { defaultValue: 'No structure yet.' })}
          </p>
        ) : (
          <div className={cm.cn(cm.sp('mx', 'auto'), cm.minW('fit'))}>
            <OrgTreeNode node={tree} root />
          </div>
        )}
      </section>
    </div>
  )
}

function OrgTreeNode({ node, root }: { node: OrgNode; root?: boolean }) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.flex({ direction: 'col', align: 'center' }), cm.sp('mx', 2))}>
      <Link
        to={`/employees/${node.id}`}
        className={cm.cn(
          cm.sp('p', 4),
          cm.flex({ direction: 'col', align: 'center' }),
          cm.cornerRadius('2xl'),
          cm.borderWidth(2),
          cm.borderColor('transparent'),
          cm.bgColor('surface-container-low'),
          cm.w({ px: 220 }),
          cm.when({ on: 'hover' }).borderColor('primary'),
          cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
          cm.when({ on: 'hover' }).shadow('md'),
          cm.transition('all'),
          root ? cm.borderColor('primary') : '',
        )}
      >
        <span
          className={cm.cn(
            cm.display('grid'),
            cm.h(14),
            cm.w(14),
            cm.placeItems('center'),
            cm.cornerRadius('full'),
            cm.bgColor('primary', 10),
            cm.textColor('primary-dark'),
            cm.textSize('xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {node.initial}
        </span>
        <p
          className={cm.cn(
            cm.sp('mt', 3),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textColor('on-surface'),
            cm.textAlign('center'),
          )}
        >
          {node.name}
        </p>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.textSize('xs'),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
            cm.textAlign('center'),
          )}
        >
          {node.title}
        </p>
        <span
          className={cm.cn(
            cm.sp('mt', 2),
            cm.sp('px', 2),
            cm.sp('py', 1),
            cm.cornerRadius('full'),
            cm.bgColor('primary', 10),
            cm.textColor('primary-dark'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          {node.department}
        </span>
      </Link>

      {node.children.length > 0 ? (
        <>
          <div
            aria-hidden="true"
            className={cm.cn(cm.h(8), cm.w('px'), cm.bgColor('outline-variant', 40))}
            style={{ backgroundColor: 'var(--color-orgchart-connector)' }}
          />
          <div
            className={cm.cn(
              cm.flex({ align: 'start', justify: 'center' }),
              cm.sp('pt', 4),
              cm.columnGap(2),
              cm.borderWidth(2, 'top'),
              cm.position('relative'),
            )}
            style={{ borderColor: 'var(--color-orgchart-connector)' }}
          >
            {node.children.map((child) => (
              <div key={child.id} className={cm.cn(cm.position('relative'))}>
                <div
                  aria-hidden="true"
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('left', '1/2'),
                    cm.offset('top', -4),
                    cm.h(4),
                    cm.w('px'),
                  )}
                  style={{ backgroundColor: 'var(--color-orgchart-connector)' }}
                />
                <OrgTreeNode node={child} />
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  )
}
