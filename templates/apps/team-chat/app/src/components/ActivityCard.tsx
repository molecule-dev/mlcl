import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface MessageRow {
  id?: string
  content?: string
  user_id?: string
  reply_count?: number
}

export default function ActivityCard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const cm = getClassMap()
  const http = useHttpClient()
  const [mentionsCount, setMentionsCount] = useState<number | null>(null)
  const [reactionsCount, setReactionsCount] = useState<number | null>(null)

  useEffect(() => {
    let active = true
    // The mentions feed is the same server-scoped source the Notifications
    // page renders — one derivation, consistent counts. (The plain
    // GET /api/messages requires a channel_id scope and 400s without one,
    // which used to log a console error on every dashboard visit.)
    http
      .get<MessageRow[]>('/api/messages/mentions')
      .then((res) => {
        if (!active) return
        const list = Array.isArray(res?.data) ? res.data : []
        setMentionsCount(list.length)
        // Reactions counter falls back to 0 until a per-user reactions endpoint
        // is wired (current API exposes /reactions/:messageId only).
        setReactionsCount(0)
      })
      .catch(() => {
        if (!active) return
        setMentionsCount(0)
        setReactionsCount(0)
      })
    return () => {
      active = false
    }
  }, [http])

  const mentions = mentionsCount ?? 0
  const reactions = reactionsCount ?? 0

  return (
    <div
      data-mol-id="activity-card"
      className={cm.cn(
        cm.sp('p', 8),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-container'),
        cm.cornerRadius('xl'),
        cm.textColor('on-primary'),
        cm.shadow('xl'),
        cm.shadowColor('primary', 20),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.position('absolute'),
          cm.offset('top', 0),
          cm.offset('right', 0),
          cm.opacity(10),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('8xl'))}>bolt</span>
      </div>
      <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 6))}>
        {t('activityCard.title', {}, { defaultValue: 'Your Activity' })}
      </h3>
      <div className={cm.grid({ cols: 2, gap: 'md' })}>
        <div
          className={cm.cn(
            cm.bgColor('surface', 10),
            cm.backdropBlur('md'),
            cm.sp('p', 4),
            cm.cornerRadius('lg'),
          )}
        >
          <span
            data-mol-id="activity-card-mentions-count"
            className={cm.cn(cm.textSize('3xl'), cm.fontWeight('extrabold'), cm.display('block'))}
          >
            {t('activityCard.mentionsCount', { count: mentions }, { defaultValue: '{{count}}' })}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.opacity(80),
            )}
          >
            {t('activityCard.mentions', {}, { defaultValue: 'Mentions' })}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.bgColor('surface', 10),
            cm.backdropBlur('md'),
            cm.sp('p', 4),
            cm.cornerRadius('lg'),
          )}
        >
          <span
            data-mol-id="activity-card-reactions-count"
            className={cm.cn(cm.textSize('3xl'), cm.fontWeight('extrabold'), cm.display('block'))}
          >
            {t('activityCard.reactionsCount', { count: reactions }, { defaultValue: '{{count}}' })}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.opacity(80),
            )}
          >
            {t('activityCard.reactions', {}, { defaultValue: 'Reactions' })}
          </span>
        </div>
      </div>
      <button
        data-mol-id="activity-card-review-mentions"
        onClick={() => navigate('/notifications')}
        className={cm.cn(
          cm.button(),
          cm.sp('mt', 6),
          cm.fontWeight('bold'),
          cm.textSize('sm'),
          cm.textPrimary,
          cm.w('full'),
          cm.sp('py', 2.5),
          cm.bgColor('surface'),
          cm.cornerRadius('default'),
          'hover:bg-opacity-90',
          cm.transition('all'),
        )}
      >
        {t('activityCard.reviewMentions', {}, { defaultValue: 'Review Mentions' })}
      </button>
    </div>
  )
}
export { ActivityCard }
