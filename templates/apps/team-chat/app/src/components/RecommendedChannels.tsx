import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface ApiChannel {
  id: string
  name: string
}

export default function RecommendedChannels() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [channels, setChannels] = useState<ApiChannel[] | null>(null)

  useEffect(() => {
    let active = true
    http
      .get<ApiChannel[]>('/api/channels')
      .then((res) => {
        if (!active) return
        const list = Array.isArray(res?.data) ? res.data : []
        setChannels(list.slice(0, 4))
      })
      .catch(() => {
        if (active) setChannels([])
      })
    return () => {
      active = false
    }
  }, [http])

  return (
    <div
      data-mol-id="recommended-channels"
      className={cm.cn(
        cm.sp('p', 6),
        cm.bgColor('surface-container-low'),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
      )}
    >
      <h3
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.sp('mb', 4),
          cm.textColor('on-surface-variant'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
        )}
      >
        {t('recommendedChannels.title', {}, { defaultValue: 'You might like' })}
      </h3>
      <div className={cm.stack(4)}>
        {channels === null ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : channels.length === 0 ? (
          <p
            data-mol-id="recommended-channels-empty"
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'recommendedChannels.empty',
              {},
              { defaultValue: 'No suggestions yet — create a channel to get started.' },
            )}
          </p>
        ) : (
          channels.map((channel) => (
            <div
              key={channel.id}
              data-mol-id={`recommended-channel-${channel.id}`}
              className={cm.flex({ align: 'center', justify: 'between' })}
            >
              <div className={cm.flex({ align: 'center', gap: 3 })}>
                <div
                  className={cm.cn(
                    cm.w(8),
                    cm.h(8),
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.cornerRadius('lg'),
                    cm.bgColor('border'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>tag</span>
                </div>
                <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                  {t(
                    'recommendedChannels.channel',
                    { name: `#${channel.name}` },
                    { defaultValue: '{{name}}' },
                  )}
                </span>
              </div>
              <Link
                data-mol-id={`recommended-channel-${channel.id}-open`}
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textColor('primary'),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.bgColor('surface'),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.borderColor('primary', undefined, 20),
                  cm.when({ on: 'hover' }).bgColor('primary'),
                  cm.when({ on: 'hover' }).textColor('on-primary'),
                  cm.transition('all'),
                )}
                to={`/channels/${channel.id}`}
              >
                {t('common.open', {}, { defaultValue: 'Open' })}
              </Link>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
export { RecommendedChannels }
