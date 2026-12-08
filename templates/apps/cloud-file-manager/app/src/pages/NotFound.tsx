import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { NimbusBrandMark } from '../components/NimbusBrandMark.js'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      data-mol-id="page-not-found"
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.sp('p', 8),
        cm.textCenter,
        cm.gradientDirection('br'),
        cm.gradientFrom('surface-bright'),
        cm.gradientTo('surface-dim'),
        cm.textColor('on-surface'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', { percent: -10 }),
          cm.offset('left', { percent: -10 }),
          cm.w({ percent: 40 }),
          cm.h({ percent: 40 }),
          cm.cornerRadius('full'),
          cm.bgColor('primary-fixed'),
          cm.opacity(30),
          cm.blur({ px: 100 }),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', { percent: -10 }),
          cm.offset('right', { percent: -10 }),
          cm.w({ percent: 50 }),
          cm.h({ percent: 50 }),
          cm.cornerRadius('full'),
          cm.bgColor('tertiary-fixed'),
          cm.opacity(25),
          cm.blur({ px: 120 }),
        )}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', gap: 'lg' }),
          cm.position('relative'),
          cm.zIndex(10),
          cm.maxW('xl'),
        )}
      >
        <NimbusBrandMark size="md" showIcon />
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(20),
            cm.h(20),
            cm.roundedFull,
            cm.sp('mt', 4),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary-container', 40),
            cm.gradientTo('tertiary-container', 40),
            cm.backdropBlur('md'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
          )}
          aria-hidden="true"
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'), cm.textColor('primary'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            cloud_off
          </span>
        </span>
        <h1
          className={cm.cn(
            cm.textSize('7xl'),
            cm.when({ from: 'md' }).textSize('8xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('tertiary-container'),
            cm.bgClip('text'),
            cm.textColor('transparent'),
          )}
        >
          {t('notFound.code', {}, { defaultValue: '404' })}
        </h1>
        <h2
          className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.textColor('on-surface'))}
        >
          {t('notFound.heading', {}, { defaultValue: 'This file is not in your archive.' })}
        </h2>
        <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
          {t(
            'notFound.body',
            {},
            {
              defaultValue:
                'The link you followed may have been moved, renamed, or removed. Head back to your library to keep working.',
            },
          )}
        </p>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'md' }),
            cm.sp('mt', 4),
            cm.when({ from: 'sm' }).flexDirection('row'),
          )}
        >
          <Link
            to="/files"
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.cornerRadius('xl'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('tertiary-container'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.shadow('lg'),
              cm.shadowColor('primary', 20),
            )}
          >
            <span className="material-symbols-outlined">folder_open</span>
            {t('notFound.primaryCta', {}, { defaultValue: 'Open My Files' })}
          </Link>
          <Link
            to="/"
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.transition('colors'),
            )}
          >
            {t('auth.backToHome', {}, { defaultValue: 'Back to home' })}
          </Link>
        </div>
      </div>
    </div>
  )
}

export default NotFound
