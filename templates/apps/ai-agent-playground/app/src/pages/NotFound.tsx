// Pattern source: bespoke — Neuron 404 with terminal pattern.
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.bgColor('surface-container-lowest'),
        cm.textColor('on-surface'),
        cm.fontFamily('body'),
        cm.position('relative'),
        cm.overflow('hidden'),
        'bg-terminal-pattern',
      )}
    >
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('top', '1/2'),
          cm.offset('left', '1/2'),
          cm.translateX('-1/2'),
          cm.translateY('-1/2'),
          cm.w({ px: 800 }),
          cm.h({ px: 800 }),
          cm.bgColor('primary', 5),
          cm.blur({ px: 120 }),
          cm.pointerEvents('none'),
        )}
      />
      <div
        className={cm.cn(
          cm.textCenter,
          cm.sp('px', 6),
          cm.position('relative'),
          cm.zIndex(10),
          cm.maxW({ px: 480 }),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.sp('mb', 4),
            cm.fontFamily('mono'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('secondary'),
          )}
        >
          {t('notFound.code', {}, { defaultValue: '// route not found · 404' })}
        </p>
        <h1
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('4xl'),
            cm.sp('mb', 4),
            cm.fontFamily('headline'),
            cm.letterSpacing('tighter'),
            cm.textColor('on-surface'),
          )}
        >
          {t('notFound.headline', {}, { defaultValue: 'Signal lost.' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mb', 6),
            cm.fontFamily('body'),
            cm.textColor('on-surface-variant'),
            cm.lineHeight('relaxed'),
          )}
        >
          {t(
            'notFound.subhead',
            {},
            { defaultValue: 'The page you tried to reach is not registered. Head back to base.' },
          )}
        </p>
        <Link
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.flex({ align: 'center', justify: 'center', gap: 2 }),
            'kinetic-gradient',
            cm.textColor('on-primary-fixed'),
            cm.fontFamily('headline'),
            cm.letterSpacing('tight'),
            cm.cornerRadius('lg'),
            cm.transition('all'),
          )}
          to="/dashboard"
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>dashboard</span>
          {t('notFound.cta', {}, { defaultValue: 'Return to Dashboard' })}
        </Link>
      </div>
    </div>
  )
}

export default NotFound
