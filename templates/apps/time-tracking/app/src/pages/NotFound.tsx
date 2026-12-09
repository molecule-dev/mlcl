import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from '../components/BrandWordmark.js'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('p', 8),
        cm.gradientDirection('br'),
        cm.gradientFrom('blue-50'),
        cm.gradientVia('slate-50'),
        cm.gradientTo('emerald-50'),
        cm.antialiased,
        cm.textColor('foreground'),
      )}
    >
      <Link to="/" className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 12))}>
        <BrandWordmark as="span" size="lg" />
      </Link>

      <div
        className={cm.cn(
          cm.sp('p', 12),
          cm.bgColor('surface'),
          cm.cornerRadius('3xl'),
          cm.shadow('xl'),
          cm.shadowColor('blue-500', 5),
          cm.maxW('xl'),
          cm.w('full'),
          cm.textAlign('center'),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('blue-600'),
            cm.sp('mb', 2),
          )}
        >
          {t('notFound.eyebrow', {}, { defaultValue: 'Untracked territory' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('7xl'),
            cm.when({ from: 'md' }).textSize('8xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.fontFamily('mono'),
            cm.tabularNumbers,
            cm.textColor('transparent'),
            cm.bgClip('text'),
            cm.gradientDirection('br'),
            cm.gradientFrom('blue-600'),
            cm.gradientTo('emerald-500'),
          )}
        >
          404
        </h1>
        <h2
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mt', 4),
          )}
        >
          {t('notFound.title', {}, { defaultValue: 'This page is off the clock' })}
        </h2>
        <p
          className={cm.cn(
            cm.textSize('base'),
            cm.textColor('foreground-secondary'),
            cm.maxW('md'),
            cm.sp('mx', 'auto'),
            cm.sp('mt', 3),
          )}
        >
          {t(
            'notFound.body',
            {},
            {
              defaultValue:
                'Looks like the link you followed has stopped tracking. Head back to your dashboard \u2014 we\u2019ll keep counting from there.',
            },
          )}
        </p>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
            cm.sp('mt', 8),
          )}
        >
          <Link
            to="/"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.textColor('foreground'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.transition('colors'),
            )}
          >
            {t('notFound.home', {}, { defaultValue: 'Go home' })}
          </Link>
          <Link
            to="/dashboard"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.gradientDirection('br'),
              cm.gradientFrom('blue-600'),
              cm.gradientTo('emerald-500'),
              cm.textColor('white'),
              cm.shadow('md'),
              cm.when({ on: 'hover' }).shadow('lg'),
              cm.transition('all'),
            )}
          >
            <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>dashboard</span>
            {t('notFound.dashboard', {}, { defaultValue: 'Open dashboard' })}
          </Link>
        </div>

        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('bottom', -24),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('blue-100', 50),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -20),
            cm.offset('top', -20),
            cm.w(56),
            cm.h(56),
            cm.cornerRadius('full'),
            cm.bgColor('success-light', 50),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
        />
      </div>
    </div>
  )
}

export default NotFound
export { NotFound as NotFoundPage }
