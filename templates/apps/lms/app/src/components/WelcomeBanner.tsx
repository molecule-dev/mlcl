import { Link } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { useDashboardStats } from '../lib/useDashboardStats.js'

function getGreetingKey(): { key: string; defaultValue: string } {
  const hour = new Date().getHours()
  if (hour < 5) return { key: 'welcomeBanner.greetingNight', defaultValue: 'Up late, {{name}}?' }
  if (hour < 12)
    return { key: 'welcomeBanner.greetingMorning', defaultValue: 'Good morning, {{name}}!' }
  if (hour < 18)
    return { key: 'welcomeBanner.greetingAfternoon', defaultValue: 'Good afternoon, {{name}}!' }
  return { key: 'welcomeBanner.greetingEvening', defaultValue: 'Good evening, {{name}}!' }
}

function WelcomeBanner() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<{ name?: string; email?: string }>()
  const firstName =
    (user?.name && user.name.split(' ')[0]) ||
    (user?.email ? user.email.split('@')[0] : '') ||
    t('welcomeBanner.guestName', {}, { defaultValue: 'there' })
  const { stats } = useDashboardStats()
  const greeting = getGreetingKey()
  const thisWeek = stats?.completedLessonsThisWeek ?? 0
  const subtitle =
    thisWeek > 0
      ? t(
          'welcomeBanner.weekProgress',
          { count: thisWeek },
          {
            defaultValue:
              "You've completed {{count}} lesson(s) this week — keep the momentum going.",
          },
        )
      : t(
          'welcomeBanner.weekStart',
          {},
          {
            defaultValue: 'Start a new lesson today — every step compounds toward mastery.',
          },
        )
  return (
    <section
      className={cm.cn(
        cm.sp('p', 10),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius('3xl'),
        cm.bgColor('primary-container'),
        cm.textColor('on-primary-container'),
        cm.shadow('xl'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div className={cm.maxW('xl')}>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('bold'),
              cm.sp('mb', 3),
              'text-display-lg',
              cm.fontFamily('headline'),
              cm.letterSpacing('tight'),
            )}
          >
            {t(greeting.key, { name: firstName }, { defaultValue: greeting.defaultValue })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.sp('mb', 8),
              cm.opacity(90),
              cm.fontFamily('body'),
            )}
            data-mol-id="welcome-banner-subtitle"
          >
            {subtitle}
          </p>
          <Link
            to="/courses"
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.textColor('primary'),
              cm.sp('px', 8),
              cm.sp('py', 3),
              cm.cornerRadius('xl'),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.shadow('lg'),
              cm.when({ on: 'hover' }).bgColor('surface'),
              cm.transition('all'),
              '',
              cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
            )}
            data-mol-id="cta-continue-learning"
          >
            {t('welcomeBanner.continueLearning', {}, { defaultValue: 'Continue Learning' })}
          </Link>
        </div>
        <div className={cm.cn(cm.display('hidden'), cm.when({ from: 'lg' }).display('block'))}>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 160 }),
              cm.opacity(10),
              cm.position('absolute'),
              cm.offset('right', -10),
              cm.offset('bottom', -10),
              cm.rotate(12),
            )}
            data-icon="auto_stories"
          >
            auto_stories
          </span>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientVia('primary-container'),
          cm.gradientTo('tertiary'),
          cm.opacity(40),
        )}
      ></div>
    </section>
  )
}

export default WelcomeBanner
export { WelcomeBanner }
