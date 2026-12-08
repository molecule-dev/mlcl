import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'lg' }),
        cm.minH('screen'),
        cm.sp('p', 8),
        cm.gradientDirection('br'),
        cm.gradientFrom({ var: '--color-hero-from-alt' }),
        cm.gradientVia('primary'),
        cm.gradientTo({ var: '--color-cat-mindfulness' }),
        cm.textColor('white'),
        cm.textAlign('center'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -32),
          cm.offset('left', -20),
          cm.w(96),
          cm.h(96),
          cm.bgColor('surface', 10),
          cm.cornerRadius('full'),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -32),
          cm.offset('right', -20),
          cm.w(96),
          cm.h(96),
          cm.bgColor('accent', 30),
          cm.cornerRadius('full'),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <svg
        className={cm.cn(cm.w(48), cm.h(48), cm.opacity(50), cm.position('relative'))}
        viewBox="0 0 100 100"
        aria-hidden="true"
      >
        {[14, 22, 30, 38, 46].map((r) => (
          <circle
            key={r}
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke="white"
            strokeWidth="0.6"
            strokeOpacity={0.6 - r / 100}
          />
        ))}
      </svg>
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'sm' }),
          cm.position('relative'),
          cm.zIndex(10),
          cm.maxW('lg'),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.4 }),
            cm.textColor('white', 70),
          )}
        >
          404
        </span>
        <h1
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('5xl'),
            cm.when({ from: 'md' }).textSize('6xl'),
            cm.letterSpacing('tight'),
            cm.lineHeight({ ratio: 0.95 }),
          )}
        >
          {t('stillpoint.notFound.title', {}, { defaultValue: 'Lost in the silence' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('lg'),
            cm.textColor('white', 85),
            cm.lineHeight('relaxed'),
            cm.sp('mt', 3),
          )}
        >
          {t(
            'stillpoint.notFound.body',
            { app: APP_NAME },
            {
              defaultValue:
                'This page is taking a long, deep breath somewhere. Let’s find a quieter spot for you in {{app}}.',
            },
          )}
        </p>
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.position('relative'),
          cm.zIndex(10),
          cm.flexWrap('wrap'),
          cm.justifyContent('center'),
        )}
      >
        <Link
          to="/home"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.cornerRadius('full'),
            cm.bgColor('surface'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).bgColor('accent'),
            cm.when({ on: 'hover' }).textColor('on-accent'),
            cm.transition('colors'),
            cm.shadow('lg'),
          )}
        >
          <span
            aria-hidden="true"
            className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            self_improvement
          </span>
          {t('stillpoint.notFound.toHome', {}, { defaultValue: 'Back to today' })}
        </Link>
        <Link
          to="/library"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('surface', undefined, 30),
            cm.when({ on: 'hover' }).bgColor('surface', 10),
            cm.transition('colors'),
          )}
        >
          {t('stillpoint.notFound.toLibrary', {}, { defaultValue: 'Browse library' })}
        </Link>
      </div>
    </div>
  )
}
