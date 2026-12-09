import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { CommandHint } from '../components/CommandHint.js'
import { QuarryBrandMark } from '../components/QuarryBrandMark.js'

/**
 * Quarry 404 — terminal-aesthetic centered card mirroring the auth shell
 * decoration (green/cyan glow + dark Quarry surface) so a wrong URL still
 * lands the user in the brand.
 *
 * Translated from catalog §16 (Empty State) recipe with the
 * api-documentation Prism-dark monospace 404 pattern noted in the polish
 * prompt for dev-tools apps.
 */
export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.position('relative'),
        cm.display('flex'),
        cm.minH('screen'),
        cm.alignItems('center'),
        cm.justifyContent('center'),
        cm.overflow('hidden'),
        cm.bgColor('background'),
        cm.fontFamily('body'),
        cm.antialiased,
      )}
    >
      <div className="glow-green" aria-hidden="true" />
      <div className="glow-cyan" aria-hidden="true" />

      <main
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('mx', 6),
          cm.display('flex'),
          cm.w('full'),
          cm.maxW('md'),
          cm.flexDirection('col'),
          cm.alignItems('center'),
          cm.gap(6),
          cm.cornerRadius('lg'),
          cm.borderWidth(),
          cm.borderColor('border'),
          cm.bgColor('surface'),
          cm.sp('p', 10),
          cm.textAlign('center'),
          cm.shadow('2xl'),
        )}
      >
        <QuarryBrandMark size="md" />

        <div
          aria-hidden="true"
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('7xl'),
            cm.fontWeight('black'),
            cm.letterSpacing('tighter'),
            cm.textColor('primary'),
          )}
          style={{
            textShadow: '0 0 24px color-mix(in srgb, var(--color-primary) 35%, transparent)',
          }}
        >
          404
        </div>

        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <h1
            className={cm.cn(
              cm.fontFamily('headline'),
              cm.textSize('xl'),
              cm.fontWeight('semibold'),
              'text-text',
            )}
          >
            {t('notFound.heading', {}, { defaultValue: 'Query returned no rows' })}
          </h1>
          <p className={cm.cn(cm.fontFamily('mono'), cm.textSize('sm'), 'text-muted')}>
            {t(
              'notFound.subheading',
              {},
              { defaultValue: 'This route is not part of any pinned connection.' },
            )}
          </p>
        </div>

        <pre
          className={cm.cn(
            cm.w('full'),
            cm.overflow('auto', 'x'),
            cm.cornerRadius('default'),
            cm.borderWidth(),
            cm.borderColor('border'),
            'bg-bg',
            cm.sp('p', 3),
            cm.textAlign('left'),
            cm.fontFamily('mono'),
            cm.textSize({ px: 12 }),
            'text-muted',
          )}
        >
          <code>
            <span className={cm.cn('text-sql-keyword')}>SELECT</span>{' '}
            <span className={cm.cn('text-sql-column')}>route</span>{' '}
            <span className={cm.cn('text-sql-keyword')}>FROM</span>{' '}
            <span className={cm.cn('text-sql-table')}>app.routes</span>
            {'\n'}
            <span className={cm.cn('text-sql-keyword')}>WHERE</span>{' '}
            <span className={cm.cn('text-sql-column')}>path</span> ={' '}
            <span
              className={cm.cn('text-sql-string')}
            >{`'${typeof window !== 'undefined' ? window.location.pathname : '/'}'`}</span>
            ;
          </code>
        </pre>

        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.flexWrap('wrap'),
            cm.justifyContent('center'),
          )}
        >
          <Link
            to="/connections"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.h(9),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('default'),
              cm.bgColor('primary'),
              cm.sp('px', 4),
              cm.fontFamily('headline'),
              cm.fontWeight('bold'),
              cm.textColor('on-primary'),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).bgColor('primary', 90),
            )}
          >
            {t('notFound.goConnections', {}, { defaultValue: 'Go to connections' })}
            <CommandHint size="xs">⌘1</CommandHint>
          </Link>
          <Link
            to="/history"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.h(9),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('border'),
              'bg-surface2',
              cm.sp('px', 4),
              cm.fontFamily('headline'),
              cm.textSize('sm'),
              'text-text',
              cm.transition('colors'),
              cm.when({ on: 'hover' }).bgColor('surface'),
            )}
          >
            {t('notFound.goQueries', {}, { defaultValue: 'Recent queries' })}
            <CommandHint size="xs">⌘H</CommandHint>
          </Link>
        </div>
      </main>
    </div>
  )
}

export default NotFound
