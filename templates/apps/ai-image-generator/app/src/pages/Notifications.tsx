import { useCallback, useState } from 'react'

import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AiImageGeneratorLayout } from '../components/AiImageGeneratorLayout.js'
import { AiImageGeneratorTopBar } from '../components/AiImageGeneratorTopBar.js'
import { EmptyState } from '../components/EmptyState.js'
import { adaptActivity } from '../lib/api-adapters.js'
import { useFetchList } from '../lib/use-fetch-list.js'

const ICONS: Record<string, string> = {
  completed: 'check_circle',
  failed: 'error',
  upscaled: 'high_quality',
  queued: 'schedule',
  shared: 'share',
}

const TONES: Record<string, string> = {
  get completed() {
    return getClassMap().cn(
      getClassMap().bgColor('success-container', 30),
      getClassMap().textColor('success'),
    )
  },
  get failed() {
    return getClassMap().cn(
      getClassMap().bgColor('error-container', 30),
      getClassMap().textColor('error'),
    )
  },
  get upscaled() {
    return getClassMap().cn(
      getClassMap().bgColor('info-container', 30),
      getClassMap().textColor('info'),
    )
  },
  get queued() {
    return getClassMap().cn(
      getClassMap().bgColor('on-surface', 10),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get shared() {
    return getClassMap().cn(
      getClassMap().bgColor('primary-container', 40),
      getClassMap().textColor('primary'),
    )
  },
}

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [marking, setMarking] = useState(false)

  const activityState = useFetchList(
    '/api/notifications',
    useCallback((row: Record<string, unknown>) => adaptActivity(row), []),
  )

  const markAllRead = useCallback(async () => {
    setMarking(true)
    try {
      await http.post('/api/notifications/mark-all-read', {})
      await activityState.refetch()
    } catch (error) {
      logError('notifications.markAllRead', error)
    } finally {
      setMarking(false)
    }
  }, [http, activityState])

  const events = activityState.data ?? []
  const grouped = events.reduce<Record<string, typeof events>>((map, event) => {
    map[event.groupKey] = map[event.groupKey] ?? []
    map[event.groupKey].push(event)
    return map
  }, {})

  const groupKeys = Object.keys(grouped)

  return (
    <AiImageGeneratorLayout>
      <AiImageGeneratorTopBar
        title={t('nav.activity', {}, { defaultValue: 'Activity' })}
        subtitle={t(
          'notifications.subtitle',
          {},
          { defaultValue: 'Generation events grouped by day' },
        )}
        actions={
          <button
            type="button"
            disabled={marking || events.length === 0}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('primary', 10),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
            onClick={markAllRead}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
              done_all
            </span>
            {marking
              ? t('common.markingEllipsis', {}, { defaultValue: 'Marking…' })
              : t('common.markAllRead', {}, { defaultValue: 'Mark all read' })}
          </button>
        }
      />

      <div className={cm.cn(cm.sp('p', 8))}>
        {activityState.loading ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('nav.loadingActivity', {}, { defaultValue: 'Loading activity…' })}
          </p>
        ) : groupKeys.length === 0 ? (
          <EmptyState
            icon="notifications_off"
            title={t('notifications.empty.title', {}, { defaultValue: 'Nothing to report' })}
            description={t(
              'notifications.empty.body',
              {},
              {
                defaultValue: 'Generation activity, sharing and credit alerts will appear here.',
              },
            )}
          />
        ) : (
          <div className={cm.flex({ direction: 'col', gap: 'lg' })}>
            {groupKeys.map((key) => (
              <section key={key} className={cm.flex({ direction: 'col', gap: 'sm' })}>
                <h2
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('xs'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(`notifications.groups.${key}`, {}, { defaultValue: key })}
                </h2>
                <ol
                  className={cm.cn(
                    cm.flex({ direction: 'col' }),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 15),
                    cm.divider('y'),
                    cm.dividerColor('outline-variant', 10),
                  )}
                >
                  {grouped[key].map((event) => (
                    <li
                      key={event.id}
                      className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('p', 4))}
                    >
                      <span
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'center' }),
                          cm.h(10),
                          cm.w(10),
                          cm.cornerRadius('full'),
                          TONES[event.type] ??
                            cm.cn(cm.bgColor('primary-container', 30), cm.textColor('primary')),
                        )}
                        aria-hidden="true"
                      >
                        <span className="material-symbols-outlined">
                          {ICONS[event.type] ?? 'auto_awesome'}
                        </span>
                      </span>
                      <div
                        className={cm.cn(
                          cm.flex({ direction: 'col' }),
                          cm.flexFactor(1),
                          cm.minW(0),
                        )}
                      >
                        <p
                          className={cm.cn(
                            cm.fontWeight('semibold'),
                            cm.textSize('sm'),
                            cm.textColor('on-surface'),
                            cm.lineClamp(1),
                          )}
                        >
                          {t(
                            `notifications.events.${event.type}`,
                            { prompt: event.prompt },
                            { defaultValue: '{{prompt}}' },
                          )}
                        </p>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontFamily('mono'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {event.when}
                        </span>
                      </div>
                      <span
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.textSize('xs'),
                          cm.sp('px', 2),
                          cm.cornerRadius('full'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          TONES[event.type] ??
                            cm.cn(cm.bgColor('primary-container', 30), cm.textColor('primary')),
                        )}
                      >
                        {event.type}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )}
      </div>
    </AiImageGeneratorLayout>
  )
}

export default Notifications
