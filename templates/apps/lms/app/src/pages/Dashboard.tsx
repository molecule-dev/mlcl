// Phase 1 baseline — verbatim JSX of design-lms-dashboard.html
// Do not hand-edit; Phase 2 will extract sections one at a time.
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import AiRecommendationCard from '../components/AiRecommendationCard.js'
import { AppShell } from '../components/AppShell.js'
import AverageScoreCard from '../components/AverageScoreCard.js'
import CompletedLessonsCard from '../components/CompletedLessonsCard.js'
import ContinueLearningSection from '../components/ContinueLearningSection.js'
import KpiCard from '../components/KpiCard.js'
import LeaderboardCard from '../components/LeaderboardCard.js'
import TopNavBar from '../components/TopNavBar.js'
import UpcomingDeadlinesSection from '../components/UpcomingDeadlinesSection.js'
import WelcomeBanner from '../components/WelcomeBanner.js'
function Dashboard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <AppShell
      desktopTopBar={<TopNavBar />}
      className={cm.cn(
        cm.surface,
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
      contentClassName={cm.cn(
        cm.sp('px', 8),
        cm.sp('pb', 12),
        cm.stack(10),
        cm.sp('pt', 6),
        cm.when({ from: 'md' }).sp('pt', 24),
      )}
    >
      {/* Main Content */}
      <div aria-label={t('nav.dashboard', {}, { defaultValue: 'Dashboard' })}>
        {/* Welcome Banner */}
        <WelcomeBanner />
        {/* Staggered Layout for Stats and Content */}
        <div className={cm.cn(cm.grid({ cols: 12, gap: 'xl' }), cm.alignItems('start'))}>
          <div
            className={cm.cn(
              cm.stack(10),
              cm.columnSpan(12),
              cm.when({ from: 'lg' }).columnSpan(8),
            )}
          >
            {/* KPI Cards */}
            <section
              className={cm.cn(
                cm.grid({ cols: 1, gap: 'lg' }),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              <KpiCard />
              <CompletedLessonsCard />
              <AverageScoreCard />
            </section>
            {/* Continue Learning Horizontal Scroll */}
            <ContinueLearningSection />
            {/* Learning Pulse (Upcoming Deadlines) */}
            <UpcomingDeadlinesSection />
          </div>
          {/* Sidebar: Leaderboard and AI */}
          <div
            className={cm.cn(
              cm.stack(10),
              cm.columnSpan(12),
              cm.when({ from: 'lg' }).columnSpan(4),
            )}
          >
            <LeaderboardCard />
            {/* AI Recommendations (Tertiary/Purple Accent) */}
            <AiRecommendationCard />
          </div>
        </div>
      </div>
    </AppShell>
  )
}

export default Dashboard
export { Dashboard, Dashboard as DashboardPage }
