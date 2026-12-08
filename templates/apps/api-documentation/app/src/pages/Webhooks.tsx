import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface WebhookEvent {
  id: string
  name: string
  description: string
  payload: string
  retry_policy?: string | null
}

export function Webhooks() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [events, setEvents] = useState<WebhookEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/webhooks')
      .then((res) => {
        if (cancelled) return
        const list = unwrapList<WebhookEvent>(res)
        setEvents(list)
        if (list.length > 0) setOpenIndex(0)
      })
      .catch(() => {
        if (!cancelled)
          setError(t('webhooks.loadError', {}, { defaultValue: 'Failed to load webhooks.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('6xl'), cm.mxAuto, cm.stack(8))}>
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('violet-400'),
            cm.fontFamily('mono'),
            cm.sp('mb', 2),
          )}
        >
          {t('webhooks.eyebrow', {}, { defaultValue: 'WEBHOOKS' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('webhooks.heading', {}, { defaultValue: 'Event subscriptions' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}>
          {loading
            ? t('webhooks.loading', {}, { defaultValue: 'Loading webhooks…' })
            : t(
                'webhooks.subheading',
                { count: events.length },
                { defaultValue: '{{count}} events · signed with HMAC-SHA256, replay-protected' },
              )}
        </p>
      </header>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : events.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('webhooks.empty', {}, { defaultValue: 'No webhook events published yet.' })}
        </p>
      ) : (
        <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
          {events.map((evt, i) => {
            const open = openIndex === i
            return (
              <li
                key={evt.id ?? evt.name}
                className={cm.cn(
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.overflow('hidden'),
                )}
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(open ? null : i)}
                  aria-expanded={open}
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 5),
                    cm.w('full'),
                    cm.textAlign('left'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                  )}
                >
                  <div className={cm.flex({ align: 'center', justify: 'between', gap: 'md' })}>
                    <code
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontFamily('mono'),
                        cm.fontWeight('bold'),
                        cm.textColor('emerald-400'),
                      )}
                    >
                      {evt.name}
                    </code>
                    <span
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                        cm.fontFamily('mono'),
                      )}
                    >
                      {open
                        ? t('webhooks.collapse', {}, { defaultValue: 'COLLAPSE' })
                        : t('webhooks.expand', {}, { defaultValue: 'EXPAND' })}
                    </span>
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.sp('mt', 2),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {evt.description}
                  </p>
                </button>
                {open && (
                  <div
                    className={cm.cn(
                      cm.borderWidth(undefined, 'top'),
                      cm.borderColor('outline-variant', undefined, 30),
                    )}
                  >
                    <div className={cm.cn(cm.sp('px', 6), cm.sp('py', 4))}>
                      <p
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('on-surface-variant'),
                          cm.fontFamily('mono'),
                          cm.sp('mb', 2),
                        )}
                      >
                        {t('webhooks.samplePayload', {}, { defaultValue: 'SAMPLE_PAYLOAD' })}
                      </p>
                      <pre
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.lineHeight('relaxed'),
                          cm.fontFamily('mono'),
                          cm.sp('p', 4),
                          cm.cornerRadius('xl'),
                          cm.overflow('auto'),
                        )}
                        style={{
                          backgroundColor: 'var(--mol-color-secondary)',
                          color: 'var(--mol-color-background-tertiary)',
                        }}
                      >
                        {evt.payload}
                      </pre>
                      {evt.retry_policy ? (
                        <>
                          <p
                            className={cm.cn(
                              cm.textSize({ px: 10 }),
                              cm.fontWeight('bold'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('widest'),
                              cm.textColor('on-surface-variant'),
                              cm.fontFamily('mono'),
                              cm.sp('mt', 4),
                              cm.sp('mb', 1),
                            )}
                          >
                            {t('webhooks.retryPolicy', {}, { defaultValue: 'RETRY_POLICY' })}
                          </p>
                          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>
                            {evt.retry_policy}
                          </p>
                        </>
                      ) : null}
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
