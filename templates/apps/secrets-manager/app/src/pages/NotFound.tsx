import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ArcanumBrandMark } from '../components/ArcanumBrandMark.js'

/**
 * Arcanum 404 — terminal-aesthetic centered card mirroring the auth
 * shell's emerald + violet glow, with a syntax-highlighted "secret not
 * found" diagnostic instead of generic copy.
 *
 * Translated from database-admin's NotFound.tsx (catalog §16 empty-state
 * recipe + dev-tools mono diagnostic block) into Arcanum's idiom.
 */
export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const path = typeof window !== 'undefined' ? window.location.pathname : '/'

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
      <div className="glow-emerald" aria-hidden="true" />
      <div className="glow-violet" aria-hidden="true" />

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
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('border'),
          cm.bgColor('surface'),
          cm.sp('p', 10),
          cm.textAlign('center'),
          cm.shadow('2xl'),
        )}
      >
        <ArcanumBrandMark size="md" />

        <div
          aria-hidden="true"
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('7xl'),
            cm.fontWeight('black'),
            cm.letterSpacing('tighter'),
            cm.textColor('primary'),
          )}
          style={{ textShadow: '0 0 28px rgba(0, 217, 146, 0.35)' }}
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
            {t('notFound.heading', {}, { defaultValue: 'Secret not found in this scope' })}
          </h1>
          <p className={cm.cn(cm.fontFamily('mono'), cm.textSize('sm'), 'text-muted')}>
            {t(
              'notFound.subheading',
              {},
              { defaultValue: 'This route is not bound to any active vault.' },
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
            cm.bgColor('background'),
            cm.sp('p', 3),
            cm.textAlign('left'),
            cm.fontFamily('mono'),
            cm.textSize({ px: 12 }),
            'text-muted',
          )}
        >
          <code>
            <span className={cm.cn(cm.textColor('primary'))}>arcanum</span>{' '}
            <span className={cm.cn('text-text')}>secrets read</span>{' '}
            <span className={cm.cn('text-secret-inherited')}>{path}</span>
            {'\n'}
            <span className={cm.cn(cm.textColor('error'))}>
              ✗ ARC_E404 · path "{path}" is not part of any vault you can read.
            </span>
          </code>
        </pre>

        <div
          className={cm.cn(
            cm.display('flex'),
            cm.flexWrap('wrap'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.gap(2),
          )}
        >
          <Link
            to="/vaults"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.h(9),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('default'),
              cm.bgColor('primary'),
              cm.sp('px', 4),
              cm.fontFamily('headline'),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('on-primary'),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).bgColor('primary', 90),
            )}
          >
            {t('notFound.goVaults', {}, { defaultValue: 'Go to vaults' })}
            <span
              aria-hidden="true"
              className="material-symbols-outlined"
              style={{ fontSize: '0.875rem' }}
            >
              arrow_forward
            </span>
          </Link>
          <Link
            to="/audit"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.h(9),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('px', 4),
              cm.fontFamily('headline'),
              cm.textSize('sm'),
              'text-text',
              cm.transition('colors'),
              cm.when({ on: 'hover' }).borderColor('primary'),
              cm.when({ on: 'hover' }).textColor('primary'),
            )}
          >
            {t('notFound.goAudit', {}, { defaultValue: 'Recent audit' })}
          </Link>
        </div>
      </main>
    </div>
  )
}

export default NotFound
