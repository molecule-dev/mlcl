import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AmbientOrbs } from '../components/AmbientOrbs.js'
import { VoiceOrb } from '../components/VoiceOrb.js'

function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.sp('px', 6),
        cm.bgColor('background'),
        cm.textColor('foreground'),
        cm.antialiased,
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <AmbientOrbs />
      <main
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', gap: 'lg' }),
          cm.textCenter,
          cm.sp('py', 12),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <VoiceOrb state="idle" size="md" />
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textMuted,
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          {t('notFound.eyebrow', {}, { defaultValue: '404 — silent on the wire' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.gradientDirection('r'),
            cm.gradientFrom('foreground'),
            cm.gradientTo('secondary'),
            cm.bgClip('text'),
            cm.textColor('transparent'),
          )}
        >
          {t('notFound.title', {}, { defaultValue: "We couldn't hear that page." })}
        </h1>
        <p className={cm.cn(cm.textMuted, cm.maxW('md'), cm.lineHeight('relaxed'))}>
          {t(
            'notFound.body',
            { brand: APP_NAME },
            { defaultValue: "{{brand}} can't find the route you spoke. Try one of these instead." },
          )}
        </p>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
          <Link
            to="/conversation"
            className={cm.cn(
              cm.roundedFull,
              cm.fontWeight('bold'),
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.gradientDirection('r'),
              cm.gradientFrom('primary'),
              cm.gradientTo('secondary'),
              cm.textColor('white'),
              cm.shadow('lg'),
              cm.shadowColor('primary', 30),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
            )}
          >
            {t('notFound.goTalk', {}, { defaultValue: 'Open a session' })}
          </Link>
          <Link
            to="/"
            className={cm.cn(
              cm.roundedFull,
              cm.fontWeight('semibold'),
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.textColor('foreground'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.transition('colors'),
            )}
          >
            {t('notFound.home', {}, { defaultValue: 'Back home' })}
          </Link>
        </div>
      </main>
    </div>
  )
}

export default NotFound
export { NotFound, NotFound as NotFoundPage }
