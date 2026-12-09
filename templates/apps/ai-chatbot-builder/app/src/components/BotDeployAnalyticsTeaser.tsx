import { Link, useParams } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
function BotDeployAnalyticsTeaser() {
  const { t } = useTranslation()
  const cm = getClassMap()
  const { id } = useParams<{ id: string }>()
  return (
    <footer
      className={cm.cn(
        cm.sp('mt', 12),
        cm.sp('p', 8),
        cm.flex({ direction: 'col', align: 'center', justify: 'between' }),
        cm.gradientDirection('br'),
        cm.gradientFrom('on-background'),
        cm.gradientTo('inverse-surface'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.when({ from: 'md' }).flexDirection('row'),
        cm.gap(6),
        cm.overflow('hidden'),
        cm.position('relative'),
      )}
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <h3
          id="botDeployAnalyticsTeaser-title"
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('bold'),
            cm.sp('mb', 2),
            cm.fontFamily('headline'),
          )}
        >
          {t('botDeployAnalyticsTeaser.title', {}, { defaultValue: 'Monitor Performance' })}
        </h3>
        <p className={cm.cn(cm.textSize('sm'), cm.maxW('sm'), cm.textColor('white', 60))}>
          {t(
            'botDeployAnalyticsTeaser.description',
            {},
            {
              defaultValue:
                'Once deployed, you can track user interactions, satisfaction rates, and common queries in your real-time dashboard.',
            },
          )}
        </p>
        <Link
          className={cm.cn(
            cm.sp('mt', 6),
            cm.sp('px', 8),
            cm.sp('py', 3),
            cm.bgColor('tertiary-fixed'),
            cm.textColor('on-tertiary-fixed'),
            cm.fontWeight('bold'),
            cm.cornerRadius('full'),
            cm.textSize('sm'),
            cm.when({ on: 'hover' }).scale(105),
            cm.transition('transform'),
          )}
          to={id ? `/bots/${id}/analytics` : '/bots'}
        >
          {t('botDeployAnalyticsTeaser.viewAnalytics', {}, { defaultValue: 'View Analytics' })}
        </Link>
      </div>
      <div
        className={cm.cn(
          cm.w('full'),
          cm.position('relative'),
          cm.when({ from: 'md' }).w('auto'),
          cm.zIndex(10),
        )}
      >
        <img
          className={cm.cn(
            cm.w('full'),
            cm.when({ from: 'md' }).w(80),
            cm.h(48),
            cm.objectFit('cover'),
            cm.cornerRadius('2xl'),
            cm.shadow('2xl'),
            cm.rotate(3),
            '',
            cm.when({ on: 'hover' }).rotate(0),
            cm.transition('all'),
            cm.duration(700),
          )}
          alt="abstract bright colored data visualization charts and graphs on a high tech interface screen with dark background"
          src="https://picsum.photos/seed/BotDeployAnalyticsTeaser-1/1200/800"
        />
      </div>
      {/* Background decorative elements */}
      <div
        className={cm.cn(
          cm.w(64),
          cm.h(64),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -20),
          cm.bgColor('primary', 20),
          cm.blur({ px: 100 }),
        )}
      ></div>
      <div
        className={cm.cn(
          cm.w(32),
          cm.h(32),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('top', 0),
          cm.offset('left', '1/2'),
          cm.bgColor('tertiary', 20),
          cm.blur({ px: 80 }),
        )}
      ></div>
    </footer>
  )
}

export default BotDeployAnalyticsTeaser
export { BotDeployAnalyticsTeaser }
