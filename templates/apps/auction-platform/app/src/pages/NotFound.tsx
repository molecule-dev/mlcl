import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ align: 'center', justify: 'center' }),
        cm.bgColor('background'),
      )}
    >
      <div
        className={cm.cn(
          cm.maxW('xl'),
          cm.sp('px', 6),
          cm.sp('py', 12),
          cm.textCenter,
          cm.stack(6),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(20),
            cm.h(20),
            cm.cornerRadius('full'),
            cm.sp('mx', 'auto'),
          )}
          style={{
            background:
              'linear-gradient(135deg, var(--mol-color-primary-light), var(--color-bid-panel))',
          }}
          aria-hidden="true"
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('4xl'))}
            style={{ color: 'var(--mol-color-primary)' }}
          >
            gavel
          </span>
        </div>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('notFound.eyebrow', {}, { defaultValue: 'Lot 404' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('5xl'),
            cm.when({ from: 'md' }).textSize('6xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('notFound.heading', {}, { defaultValue: 'Going once… going twice…' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('lg'),
            cm.textColor('on-surface-variant'),
            cm.maxW('md'),
            cm.sp('mx', 'auto'),
            cm.lineHeight('relaxed'),
          )}
        >
          {t(
            'notFound.body',
            {},
            {
              defaultValue:
                'We can’t find the page you’re looking for. The auction may have ended — or this lot was never listed.',
            },
          )}
        </p>
        <div className={cm.flex({ align: 'center', justify: 'center', gap: 'sm', wrap: 'wrap' })}>
          <Link
            to="/auctions"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.cornerRadius('full'),
              cm.textColor('white'),
              cm.fontWeight('bold'),
              cm.shadow('md'),
              cm.shadowColor('primary', 30),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
            )}
            style={{
              background:
                'linear-gradient(135deg, var(--mol-color-primary), var(--color-primary-gradient-end))',
            }}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              explore
            </span>
            {t('notFound.browseCta', {}, { defaultValue: 'Browse live auctions' })}
          </Link>
          <Link
            to="/"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.cornerRadius('full'),
              cm.fontWeight('semibold'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            )}
          >
            {t('notFound.homeCta', {}, { defaultValue: 'Go home' })}
          </Link>
        </div>
      </div>
    </div>
  )
}

export default NotFound
