import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.minH({ vh: 60 }),
        cm.textAlign('center'),
        cm.sp('px', 6),
        cm.sp('py', 16),
      )}
    >
      <div
        className={cm.cn(
          cm.w(20),
          cm.h(20),
          cm.flex({ align: 'center', justify: 'center' }),
          cm.roundedFull,
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-dark'),
          cm.textColor('white'),
          cm.shadow('lg'),
          cm.shadowColor('primary', 30),
          cm.sp('mb', 6),
        )}
        aria-hidden
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('4xl'))}>manage_search</span>
      </div>
      <p
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.textSize({ px: 10 }),
          cm.textTransform('uppercase'),
          cm.letterSpacing({ em: 0.3 }),
          cm.textColor('primary'),
          cm.sp('mb', 2),
        )}
      >
        {t('notFound.eyebrow', {}, { defaultValue: '404 · Lost in the agora' })}
      </p>
      <h1
        className={cm.cn(
          cm.textSize('4xl'),
          cm.fontWeight('bold'),
          cm.letterSpacing('tight'),
          cm.textColor('on-surface'),
          cm.sp('mb', 3),
        )}
      >
        {t('notFound.heading', {}, { defaultValue: "This thread isn't here." })}
      </h1>
      <p
        className={cm.cn(
          cm.textSize('base'),
          cm.maxW('md'),
          cm.textColor('on-surface-variant'),
          cm.lineHeight('relaxed'),
          cm.sp('mb', 6),
        )}
      >
        {t(
          'notFound.body',
          {},
          {
            defaultValue:
              'It might have been locked into the archive, or the URL drifted. Wander back to the agora and pick up another conversation.',
          },
        )}
      </p>
      <div
        className={cm.cn(cm.flex({ gap: 'sm' }), cm.flexWrap('wrap'), cm.justifyContent('center'))}
      >
        <Link
          to="/c"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.roundedFull,
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary-dark'),
            cm.transition('colors'),
            cm.shadow('sm'),
            cm.shadowColor('primary', 30),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden>
            forum
          </span>
          {t('notFound.browseCta', {}, { defaultValue: 'Browse categories' })}
        </Link>
        <Link
          to="/search"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.roundedFull,
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.bgColor('surface-container'),
            cm.when({ on: 'hover' }).bgColor('surface-container-high'),
            cm.textColor('on-surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden>
            search
          </span>
          {t('notFound.searchCta', {}, { defaultValue: 'Search the archive' })}
        </Link>
      </div>
    </div>
  )
}

export default NotFound
