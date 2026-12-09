import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Dark monospace 404 — DESIGN.md spec: "Dark centered 404 with monospace
 * endpoint-not-found message and link back to docs."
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
      )}
      style={{
        backgroundColor: 'var(--mol-color-secondary)',
        color: 'var(--mol-color-background-tertiary)',
      }}
    >
      <div
        className={cm.cn(cm.position('absolute'), cm.inset(0), cm.pointerEvents('none'))}
        style={{
          backgroundImage:
            'radial-gradient(circle at 30% 30%, color-mix(in srgb, var(--color-method-get) 10%, transparent), transparent 45%),' +
            'radial-gradient(circle at 70% 60%, color-mix(in srgb, var(--color-method-patch) 8%, transparent), transparent 40%)',
        }}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.textAlign('center'),
          cm.spaceBetween(6, 'vertical'),
          cm.maxW('md'),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('emerald-400'),
            cm.fontFamily('mono'),
          )}
        >
          {t('notFound.eyebrow', {}, { defaultValue: 'HTTP 404' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('7xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
          )}
        >
          <span className={cm.textColor('emerald-400')}>{`{`}</span>endpoint
          <span className={cm.textColor('emerald-400')}>{`}`}</span>
        </h1>
        <pre
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontFamily('mono'),
            cm.lineHeight('relaxed'),
            cm.bgColor('foreground', 30),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.textAlign('left'),
            cm.overflow('auto'),
          )}
        >
          {`> GET ${typeof window !== 'undefined' ? window.location.pathname : '/missing'}
< 404 Not Found
{
  "error": "endpoint_not_found",
  "message": "No route matches this path."
}`}
        </pre>
        <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
          {t(
            'notFound.body',
            {},
            { defaultValue: "The path you tried doesn't exist (yet). The docs are still home." },
          )}
        </p>
        <Link
          to="/"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.cornerRadius('full'),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.bgColor('emerald-500'),
            cm.textColor('foreground'),
            cm.when({ on: 'hover' }).bgColor('emerald-400'),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_back
          </span>
          {t('auth.backToHome', {}, { defaultValue: 'Back to home' })}
        </Link>
      </div>
    </div>
  )
}
