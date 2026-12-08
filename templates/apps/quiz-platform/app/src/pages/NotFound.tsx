import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

export function NotFound() {
  const { t } = useTranslation()
  const cm = getClassMap()

  return (
    <main
      data-testid="not-found"
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ align: 'center', justify: 'center' }),
        cm.gradientDirection('br'),
        cm.gradientFrom({ var: '--quiz-gradient-from' }),
        cm.gradientVia('primary'),
        cm.gradientTo({ var: '--quiz-gradient-to' }),
        cm.textColor('white'),
        cm.sp('p', 6),
      )}
    >
      <div className={cm.cn(cm.maxW('md'), cm.textAlign('center'))}>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontWeight('black'),
            cm.textColor('amber-300'),
            cm.sp('mb', 3),
          )}
        >
          {t('notFound.eyebrow', {}, { defaultValue: '404 · No such quiz' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('6xl'),
            cm.when({ from: 'md' }).textSize('7xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mb', 3),
          )}
        >
          404
        </h1>
        <p className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'), cm.sp('mb', 6))}>
          {t('notFound.title', { app: APP_NAME }, { defaultValue: 'That route is empty.' })}
        </p>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 70), cm.sp('mb', 8))}>
          {t(
            'notFound.body',
            {},
            { defaultValue: 'Try a different code or head back to the lobby.' },
          )}
        </p>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 3 }),
            cm.flexWrap('wrap'),
          )}
        >
          <Link
            to="/discover"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.cornerRadius('2xl'),
              cm.bgColor('amber-400'),
              cm.textColor('amber-950'),
              cm.textSize('xs'),
              cm.fontWeight('extrabold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t('notFound.backToDiscover', {}, { defaultValue: 'Browse quizzes' })}
          </Link>
          <Link
            to="/"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface', 10),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 20),
              cm.textSize('xs'),
              cm.fontWeight('extrabold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t('notFound.backHome', {}, { defaultValue: 'Back home' })}
          </Link>
        </div>
      </div>
    </main>
  )
}

export default NotFound
