import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { KbdBadge } from '../components/KbdBadge.js'

/**
 * 404 — keyboard-driven flavor: monospace clipboard-empty illustration
 * with `Esc` shortcut suggestion to head back to Clips.
 */
export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('px', 6),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
      style={{
        background:
          'linear-gradient(135deg, var(--color-background) 0%, var(--color-surface-active) 100%)',
      }}
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -32),
          cm.offset('right', -24),
          cm.w({ rem: 36 }),
          cm.h({ rem: 36 }),
          cm.cornerRadius('full'),
          cm.pointerEvents('none'),
        )}
        style={{ background: 'var(--color-primary)', filter: 'blur(140px)', opacity: 0.16 }}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -32),
          cm.offset('left', -24),
          cm.w({ rem: 32 }),
          cm.h({ rem: 32 }),
          cm.cornerRadius('full'),
          cm.pointerEvents('none'),
        )}
        style={{ background: 'var(--color-primary-light)', filter: 'blur(140px)', opacity: 0.14 }}
      />

      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', gap: 'lg' }),
          cm.textCenter,
          cm.position('relative'),
          cm.zIndex(10),
          cm.maxW('lg'),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
            cm.fontFamily('mono'),
          )}
        >
          {t('notFound.eyebrow', {}, { defaultValue: 'HTTP 404' })}
        </p>

        <h1
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.letterSpacing('tighter'),
            cm.textSize('7xl'),
            cm.when({ from: 'md' }).textSize('8xl'),
            cm.fontFamily('mono'),
          )}
          style={{ color: 'var(--color-primary)' }}
        >
          {`{void}`}
        </h1>

        <p
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('notFound.heading', {}, { defaultValue: 'Nothing in the clipboard for that path.' })}
        </p>

        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('md'))}>
          {t(
            'notFound.body',
            {},
            {
              defaultValue:
                "The page you tried to copy doesn't exist (yet). Hit escape and head home.",
            },
          )}
        </p>

        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('mt', 4))}>
          <Link
            to="/clips"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('md'),
              cm.textColor('white'),
              cm.transition('all'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
            )}
            style={{ background: 'var(--color-primary)' }}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
              arrow_back
            </span>
            <span>{t('notFound.backCta', {}, { defaultValue: 'Back to Clips' })}</span>
            <KbdBadge>Esc</KbdBadge>
          </Link>

          <Link
            to="/"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
            style={{ color: 'var(--color-primary)' }}
          >
            {t('notFound.landingLink', {}, { defaultValue: 'Or visit the landing page' })}
          </Link>
        </div>
      </div>
    </div>
  )
}

export default NotFound
export { NotFound as NotFoundPage }
