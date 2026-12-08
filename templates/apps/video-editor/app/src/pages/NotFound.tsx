import { Link, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from '../components/BrandWordmark.js'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const location = useLocation()

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.bgColor({ var: '--video-input-bg' }),
        cm.textColor({ var: '--video-text-primary' }),
        cm.fontFamily('body'),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.textAlign('center'),
      )}
    >
      <div
        aria-hidden
        className={cm.cn(cm.position('absolute'), cm.inset(0), cm.pointerEvents('none'))}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', -40),
            cm.offset('right', -40),
            cm.w({ px: 480 }),
            cm.h({ px: 480 }),
            cm.cornerRadius('full'),
            cm.bgColor({ var: '--video-cta-from' }, 15),
            cm.blur({ px: 120 }),
          )}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', -40),
            cm.offset('left', -40),
            cm.w({ px: 480 }),
            cm.h({ px: 480 }),
            cm.cornerRadius('full'),
            cm.bgColor({ var: '--video-link-hover' }, 15),
            cm.blur({ px: 120 }),
          )}
        />
      </div>

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.maxW({ px: 520 }),
          cm.sp('px', 6),
        )}
      >
        <BrandWordmark size="md" />
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.sp('mt', 8),
            cm.fontFamily('mono'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor({ var: '--video-link' }),
          )}
        >
          {t('notFound.eyebrow', {}, { defaultValue: '// 404 — clip not on the timeline' })}
        </p>
        <h1
          className={cm.cn(
            cm.sp('mt', 3),
            cm.fontWeight('extrabold'),
            cm.textSize('6xl'),
            cm.when({ from: 'md' }).textSize('7xl'),
            cm.letterSpacing('tight'),
          )}
        >
          <span
            className={cm.cn(
              cm.bgClip('text'),
              cm.textColor('transparent'),
              cm.gradientDirection('r'),
              cm.gradientFrom({ var: '--video-link' }),
              cm.gradientVia({ var: '--video-cta-from' }),
              cm.gradientTo({ var: '--video-cta-to' }),
            )}
          >
            404
          </span>
        </h1>
        <p
          className={cm.cn(
            cm.textSize('lg'),
            cm.sp('mt', 4),
            cm.textColor({ var: '--video-text-primary' }),
          )}
        >
          {t('notFound.heading', {}, { defaultValue: 'This frame never made the cut.' })}
        </p>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 2),
            cm.textColor({ var: '--video-text-muted-alt' }),
          )}
        >
          {t(
            'notFound.body',
            { path: location.pathname },
            {
              defaultValue:
                'The route “{{path}}” isn’t in this project. Check the URL or scrub back to the dashboard.',
            },
          )}
        </p>
        <div
          className={cm.cn(cm.flex({ align: 'center', justify: 'center', gap: 3 }), cm.sp('mt', 8))}
        >
          <Link
            to="/"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.flex({ align: 'center', gap: 2 }),
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.cornerRadius('lg'),
              cm.gradientDirection('r'),
              cm.gradientFrom({ var: '--video-cta-from' }),
              cm.gradientTo({ var: '--video-cta-to' }),
              cm.textColor('white'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>home</span>
            <span>{t('auth.backToLanding', {}, { defaultValue: 'Back to landing' })}</span>
          </Link>
          <Link
            to="/dashboard"
            className={cm.cn(
              cm.fontWeight('medium'),
              cm.flex({ align: 'center', gap: 2 }),
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor({ var: '--video-border-subtle' }),
              cm.when({ on: 'hover' }).borderColor({ var: '--video-cta-from' }, undefined, 40),
              cm.textColor({ var: '--video-text-primary' }),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>dashboard</span>
            <span>{t('notFound.dashboard', {}, { defaultValue: 'Open dashboard' })}</span>
          </Link>
        </div>
      </div>
    </div>
  )
}

export default NotFound
