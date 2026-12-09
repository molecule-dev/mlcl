import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface MessagePreviewCardProps {
  channel: string
  time: string
  author: string
  message: string
}

export default function MessagePreviewCard({
  channel,
  time,
  author,
  message,
}: MessagePreviewCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <button
      type="button"
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('p', 5),
        cm.w('full'),
        cm.cursorPointer,
        cm.textAlign('left'),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateX(1),
        cm.transition('transform'),
        cm.accentCard({ tone: 'primary' }),
      )}
      onClick={() => navigate(`/channels/${encodeURIComponent(channel)}`)}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
        <div
          className={cm.cn(
            cm.w(12),
            cm.h(12),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.cornerRadius('lg'),
            cm.bgColor('surface-secondary'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span className={cm.cn('material-symbols-outlined')}>tag</span>
        </div>
        <div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
            <span className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
              {channel}
            </span>
            <span className={cm.cn(cm.textSize({ px: 10 }), cm.textColor('on-surface-variant'))}>
              {time}
            </span>
          </div>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.textTruncate,
              cm.maxW('md'),
            )}
          >
            <span className={cm.cn(cm.fontWeight('semibold'), cm.textPrimary)}>
              {author}
              {t('messagePreviewCard.authorSeparator', {}, { defaultValue: ':' })}
            </span>
            {message}
          </p>
        </div>
      </div>
      <span className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant', 30))}>
        chevron_right
      </span>
    </button>
  )
}
export { MessagePreviewCard }
