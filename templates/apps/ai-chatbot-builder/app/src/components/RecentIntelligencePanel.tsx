import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import SystemHealthCard from './SystemHealthCard.js'
type RecentIntelligencePanelProps = {
  conversations?: Array<{
    id: string
    botLabel?: string
    question?: string
    answer?: string
    rating?: number | string
  }>
  loading?: boolean
}
function RecentIntelligencePanel({
  conversations = [],
  loading = false,
}: RecentIntelligencePanelProps) {
  const cm = getClassMap()
  const navigate = useNavigate()
  const { t } = useTranslation()
  return (
    <div className={cm.cn(cm.stack(6), cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(4))}>
      <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
        {t('recentIntelligencePanel.title', {}, { defaultValue: 'Recent Intelligence' })}
      </h2>
      <div
        className={cm.cn(
          'glass-card',
          cm.cornerRadius({ rem: 2 }),
          cm.borderWidth(),
          cm.borderColor('surface'),
          cm.shadow('sm'),
          cm.overflow('hidden'),
        )}
      >
        {conversations.length === 0 && !loading ? (
          <div className={cm.cn(cm.sp('p', 8), cm.textCenter)}>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'recentIntelligencePanel.empty',
                {},
                { defaultValue: 'No conversations yet — test your bot to generate intelligence.' },
              )}
            </p>
          </div>
        ) : (
          conversations.slice(0, 3).map((conv, i, arr) => (
            <div
              key={conv.id}
              className={cm.cn(
                cm.sp('p', 4),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
                i < arr.length - 1 &&
                  cm.cn(
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('surface-container-low'),
                  ),
              )}
            >
              <div
                className={cm.cn(cm.flex({ justify: 'between', align: 'center' }), cm.sp('mb', 2))}
              >
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.sp('px', 2),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.textColor('on-surface-variant'),
                    cm.bgColor('surface-container'),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('default'),
                  )}
                >
                  {conv.botLabel ||
                    t('recentIntelligencePanel.botFallback', {}, { defaultValue: 'Bot' })}
                </span>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.gap(0.5),
                    cm.textColor('tertiary'),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                    data-icon="star"
                    data-weight="fill"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                  <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'))}>
                    {String(conv.rating ?? '—')}
                  </span>
                </div>
              </div>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.sp('mb', 1),
                  cm.textColor('on-surface'),
                  cm.textTruncate,
                )}
              >
                "{conv.question || ''}"
              </p>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.textColor('on-surface-variant'),
                  cm.lineClamp(2),
                  cm.italic,
                )}
              >
                "{conv.answer || ''}"
              </p>
            </div>
          ))
        )}
        <div className={cm.cn(cm.sp('p', 4), cm.textCenter, cm.bgColor('surface-container-low'))}>
          <button
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textPrimary,
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
            onClick={() => navigate('/test-chat')}
          >
            {t('recentIntelligencePanel.viewLiveFeed', {}, { defaultValue: 'View Live Feed' })}
          </button>
        </div>
      </div>
      {/* Small Confidence Chip Section */}
      <SystemHealthCard />
    </div>
  )
}
export default RecentIntelligencePanel
export { RecentIntelligencePanel }
