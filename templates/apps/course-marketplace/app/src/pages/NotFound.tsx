import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.bgColor('background'),
      )}
    >
      <Header />
      <main
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 6 }),
          cm.sp('p', 12),
          cm.flexFactor(1),
          cm.textAlign('center'),
        )}
      >
        <div className={cm.cn(cm.position('relative'))}>
          <span
            className={cm.cn(
              cm.textSize({ rem: 10 }),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
              cm.lineHeight('none'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.bgClip('text'),
              cm.textColor('transparent'),
            )}
            aria-hidden="true"
          >
            404
          </span>
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', -8),
              cm.offset('right', -8),
              cm.w(32),
              cm.h(32),
              cm.bgColor('secondary-fixed', 30),
              cm.cornerRadius('full'),
              cm.blur('3xl'),
              cm.pointerEvents('none'),
            )}
          ></div>
        </div>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('notFound.title', {}, { defaultValue: 'Lesson not found' })}
        </h1>
        <p
          className={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.maxW('md'),
            cm.lineHeight('relaxed'),
          )}
        >
          {t(
            'notFound.body',
            {},
            {
              defaultValue:
                "The page you're looking for has been moved or doesn't exist. Browse the archive to find your next course.",
            },
          )}
        </p>
        <div className={cm.cn(cm.display('flex'), cm.gap(4))}>
          <Link
            to="/"
            data-mol-id="notfound-home"
            className={cm.cn(
              cm.sp('px', 7),
              cm.sp('py', 3),
              cm.cornerRadius('xl'),
              cm.bgColor('primary-container'),
              cm.textColor('on-primary'),
              cm.fontWeight('bold'),
              cm.shadow('md'),
              cm.when({ on: 'hover' }).bgColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('auth.backToLanding', {}, { defaultValue: 'Back to landing' })}
          </Link>
          <Link
            to="/browse"
            data-mol-id="notfound-browse"
            className={cm.cn(
              cm.sp('px', 7),
              cm.sp('py', 3),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low'),
              cm.textColor('on-surface'),
              cm.fontWeight('bold'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.transition('colors'),
            )}
          >
            {t('notFound.browseCourses', {}, { defaultValue: 'Browse courses' })}
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  )
}

export default NotFound
